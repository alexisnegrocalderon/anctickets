import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { attendeeKey, formatDocument, fullName, type AttendeeInfo } from "@/lib/identity";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = SupabaseClient<any, any, any>;

type Row = {
  order_id: string;
  ticket_type_id: string;
  seq: number;
  first_name: string;
  last_name: string;
  document_type: string;
  document: string;
};

const COLUMNS = "order_id, ticket_type_id, seq, first_name, last_name, document_type, document";
const PAGE = 1000;

function toInfo(r: Row): AttendeeInfo {
  return { name: fullName(r.first_name, r.last_name), document: formatDocument(r.document_type, r.document) };
}

/**
 * Identidad de TODAS las entradas de un evento (escáner sin internet y CSV).
 * Devuelve null si no se pudo leer (p. ej. la migración 0017 aún no está
 * aplicada): quien llama decide qué hacer, y nunca debe romper la descarga.
 */
export async function readAttendeesByEvent(admin: AnyClient, eventId: string): Promise<Map<string, AttendeeInfo> | null> {
  const map = new Map<string, AttendeeInfo>();
  try {
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin
        .from("order_attendees")
        .select(COLUMNS)
        .eq("event_id", eventId)
        .order("order_id", { ascending: true })
        .order("ticket_type_id", { ascending: true })
        .order("seq", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) return null;
      for (const r of (data ?? []) as Row[]) map.set(attendeeKey(r.order_id, r.ticket_type_id, r.seq), toInfo(r));
      if (!data || data.length < PAGE) break;
    }
  } catch {
    return null;
  }
  return map;
}

/** Identidad de las entradas de unas órdenes (búsqueda manual, páginas de la compra). Vacío si no se pudo leer. */
export async function readAttendeesForOrders(admin: AnyClient, orderIds: string[]): Promise<Map<string, AttendeeInfo>> {
  const map = new Map<string, AttendeeInfo>();
  const ids = [...new Set(orderIds)];
  if (ids.length === 0) return map;
  try {
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await admin.from("order_attendees").select(COLUMNS).in("order_id", ids.slice(i, i + 200));
      if (error) return map;
      for (const r of (data ?? []) as Row[]) map.set(attendeeKey(r.order_id, r.ticket_type_id, r.seq), toInfo(r));
    }
  } catch {
    // Sin la identidad, quien llama muestra lo que tenía antes.
  }
  return map;
}

export type TicketIdentity =
  | { state: "ok"; name: string; document: string }
  /** La entrada existe pero no tiene documento registrado (compras anteriores, cortesías viejas). */
  | { state: "missing" }
  /** No se pudo consultar: la puerta lo avisa en vez de callar. */
  | { state: "error" };

/** Quién usa esta entrada. Se llama DESPUÉS de registrar el ingreso y nunca lanza. */
export async function readTicketIdentity(admin: AnyClient, ticketId: string): Promise<TicketIdentity> {
  try {
    const { data: ticket, error } = await admin
      .from("tickets")
      .select("order_id, ticket_type_id, seq")
      .eq("id", ticketId)
      .maybeSingle();
    if (error || !ticket) return { state: "error" };
    const t = ticket as { order_id: string; ticket_type_id: string; seq: number };

    const { data: row, error: rowError } = await admin
      .from("order_attendees")
      .select(COLUMNS)
      .eq("order_id", t.order_id)
      .eq("ticket_type_id", t.ticket_type_id)
      .eq("seq", t.seq)
      .maybeSingle();
    if (rowError) return { state: "error" };
    if (!row) return { state: "missing" };
    const info = toInfo(row as Row);
    return { state: "ok", name: info.name, document: info.document };
  } catch {
    return { state: "error" };
  }
}
