import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readAttendeesForOrders } from "@/lib/attendees";
import { attendeeKey, documentSearchKey } from "@/lib/identity";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Búsqueda manual de asistentes en la puerta (nombre, RUT o pasaporte, correo o código). Organizador y staff. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const url = new URL(request.url);
  const eventId = url.searchParams.get("eventId") ?? "";
  const q = (url.searchParams.get("q") ?? "").trim();

  if (!UUID_RE.test(eventId)) {
    return NextResponse.json({ error: "Evento inválido" }, { status: 400 });
  }
  if (q.length < 2) return NextResponse.json({ results: [] });

  const admin = createAdminClient();
  const { data: allowed } = await admin.rpc("can_scan_event", { p_event_id: eventId, p_user_id: user.id });
  if (!allowed) return NextResponse.json({ error: "No tienes acceso a este evento" }, { status: 403 });

  type TicketRow = {
    qr_code: string;
    status: string;
    used_at: string | null;
    holder_name: string | null;
    holder_email: string | null;
    order_id: string;
    ticket_type_id: string;
    seq: number;
    ticket_types: { name: string } | null;
  };
  const SELECT = "qr_code, status, used_at, holder_name, holder_email, order_id, ticket_type_id, seq, ticket_types(name)";

  let tickets: TicketRow[] = [];

  if (UUID_RE.test(q)) {
    const { data, error } = await admin
      .from("tickets")
      .select(SELECT)
      .eq("event_id", eventId)
      .eq("qr_code", q.toLowerCase())
      .limit(20)
      .returns<TicketRow[]>();
    if (error) {
      console.error("Búsqueda de tickets falló:", error);
      return NextResponse.json({ error: "No se pudo buscar" }, { status: 500 });
    }
    tickets = data ?? [];
  } else {
    // Se quitan los caracteres que tienen significado en filtros PostgREST / LIKE.
    const term = q.replace(/[%,()*\\_]/g, " ").trim();

    // a) por nombre o correo de quien compró, como siempre
    const { data, error } = await admin
      .from("tickets")
      .select(SELECT)
      .eq("event_id", eventId)
      .or(`holder_name.ilike.%${term}%,holder_email.ilike.%${term}%`)
      .order("holder_name", { ascending: true })
      .limit(20)
      .returns<TicketRow[]>();
    if (error) {
      console.error("Búsqueda de tickets falló:", error);
      return NextResponse.json({ error: "No se pudo buscar" }, { status: 500 });
    }
    tickets = data ?? [];

    // b) por quien usa cada entrada: nombre, apellido o documento (el RUT se encuentra aunque se escriba sin puntos ni guion)
    try {
      const words = term.split(/\s+/).filter((w) => w.length >= 2).slice(0, 4);
      const conds = words.flatMap((w) => [`first_name.ilike.%${w}%`, `last_name.ilike.%${w}%`]);
      const docKey = documentSearchKey(q);
      if (docKey.length >= 3) conds.push(`document_key.ilike.%${docKey}%`);
      if (conds.length > 0) {
        const { data: hits } = await admin
          .from("order_attendees")
          .select("order_id, ticket_type_id, seq")
          .eq("event_id", eventId)
          .or(conds.join(","))
          .limit(40);
        const wanted = new Set((hits ?? []).map((h) => attendeeKey(h.order_id, h.ticket_type_id, h.seq)));
        if (wanted.size > 0) {
          const orderIds = [...new Set((hits ?? []).map((h) => h.order_id))];
          const { data: byIdentity } = await admin
            .from("tickets")
            .select(SELECT)
            .eq("event_id", eventId)
            .in("order_id", orderIds)
            .returns<TicketRow[]>();
          const seen = new Set(tickets.map((t) => t.qr_code));
          for (const t of byIdentity ?? []) {
            if (wanted.has(attendeeKey(t.order_id, t.ticket_type_id, t.seq)) && !seen.has(t.qr_code)) {
              tickets.push(t);
              seen.add(t.qr_code);
            }
          }
        }
      }
    } catch {
      // Sin la identidad (p. ej. migración sin aplicar) la búsqueda sigue como antes.
    }
    tickets = tickets.slice(0, 20);
  }

  // Quién usa cada entrada (nombre y documento) para mostrarlo al lado.
  const who = await readAttendeesForOrders(admin, tickets.map((t) => t.order_id));
  const data = tickets;

  return NextResponse.json({
    results: data.map((t) => {
      const person = who.get(attendeeKey(t.order_id, t.ticket_type_id, t.seq));
      return {
        qrCode: t.qr_code,
        status: t.status,
        usedAt: t.used_at,
        holderName: person?.name ?? t.holder_name,
        holderEmail: t.holder_email,
        holderDocument: person?.document ?? null,
        ticketType: t.ticket_types?.name ?? null,
      };
    }),
  });
}
