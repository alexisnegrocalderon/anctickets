import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateFees } from "@/lib/fees";
import { createMpPreference } from "@/lib/mercadopago";
import { getFreshSellerToken, getMpAccountByOrganizer } from "@/lib/mp-accounts";
import {
  buildQuote,
  CheckoutError,
  friendlyRpcError,
  orderRpcArgs,
  type CheckoutItemInput,
} from "@/lib/checkout";
import { deliverOrderEmail } from "@/lib/orders";
import { AMBASSADOR_COOKIE, siteUrl } from "@/lib/site";
import { readCheckoutMode } from "@/lib/checkout-mode";
import { LOGIN_REQUIRED, decideBuyerAccess } from "@/lib/guest-checkout";
import { expectedEntries, validateAttendees, validateBuyer, type GuestBuyer } from "@/lib/guest-buyer";
import { orderLinkPath, signOrderLink } from "@/lib/order-link";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const loggedIn = !!(user && user.email);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    // Sin sesión y sin cuerpo legible: se pide iniciar sesión, como siempre.
    if (!loggedIn) return NextResponse.json({ error: LOGIN_REQUIRED }, { status: 401 });
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  // Los datos de quien compra (identidad, WhatsApp y, sin sesión, el correo) vienen en `buyer`,
  // y los de cada entrada en `attendees`. Se piden SIEMPRE: con o sin cuenta de Google, de pago o gratis.
  const buyerRaw = body.buyer && typeof body.buyer === "object" ? (body.buyer as Record<string, unknown>) : null;
  if (!loggedIn && !buyerRaw) {
    return NextResponse.json({ error: LOGIN_REQUIRED }, { status: 401 });
  }
  // Campo trampa que una persona nunca ve ni llena: si viene con algo, es un bot.
  if (buyerRaw && typeof buyerRaw.website === "string" && buyerRaw.website.trim() !== "") {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  const eventId = String(body.eventId ?? "");
  const items: CheckoutItemInput[] = Array.isArray(body.items) ? (body.items as CheckoutItemInput[]) : [];
  const cookieStore = await cookies();
  const ambassadorCode =
    (typeof body.ambassadorCode === "string" && body.ambassadorCode) ||
    cookieStore.get(AMBASSADOR_COOKIE)?.value ||
    null;

  const admin = createAdminClient();

  try {
    const quote = await buildQuote(admin, {
      eventId,
      items,
      discountCode: typeof body.discountCode === "string" ? body.discountCode : null,
      ambassadorCode,
    });
    const { event, priced } = quote;
    const site = siteUrl();

    // ¿Con quién se compra? Con sesión, como siempre. Sin sesión solo si la
    // productora activó la compra directa y la compra no es gratis.
    let buyerAccount: { id: string | null; email: string };
    let identity: GuestBuyer;
    let isGuest = false;
    if (loggedIn) {
      const checked = validateBuyer(buyerRaw, user!.email);
      if (!checked.ok) {
        return NextResponse.json({ error: checked.error, field: checked.field, scope: "buyer" }, { status: 400 });
      }
      identity = checked.value;
      buyerAccount = { id: user!.id, email: user!.email! };
    } else {
      isGuest = true;
      const mode = await readCheckoutMode(admin, event.organizer_id);
      const first = decideBuyerAccess({ loggedIn: false, hasGuestPayload: true, mode, isFree: priced.isFree, pendingForEmail: 0 });
      if (!first.ok) return NextResponse.json({ error: first.error }, { status: first.status });

      const parsed = validateBuyer(buyerRaw, null);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error, field: parsed.field, scope: "buyer" }, { status: 400 });

      // Falla cerrado ANTES de reservar nada: sin el secreto no se puede firmar el enlace de la compra.
      try {
        signOrderLink("00000000-0000-4000-8000-000000000000");
      } catch {
        console.error("Compra directa no disponible: falta MP_WEBHOOK_SECRET");
        return NextResponse.json({ error: "La compra directa no está disponible por ahora. Inicia sesión para comprar." }, { status: 503 });
      }

      const { count } = await admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending")
        .eq("buyer_email", parsed.value.email)
        .gt("reserved_until", new Date().toISOString());
      const access = decideBuyerAccess({ loggedIn: false, hasGuestPayload: true, mode, isFree: priced.isFree, pendingForEmail: count ?? 0 });
      if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

      identity = parsed.value;
      buyerAccount = { id: null, email: identity.email };
    }

    // Identidad de CADA entrada: en la puerta el documento se compara con el carné.
    const attendeesChecked = validateAttendees(body.attendees, expectedEntries(priced.lines));
    if (!attendeesChecked.ok) {
      return NextResponse.json(
        { error: attendeesChecked.error, entry: attendeesChecked.entry, field: attendeesChecked.field, scope: "attendee" },
        { status: 400 }
      );
    }
    const attendees = attendeesChecked.value;

    // Para cobrar necesitamos el token del vendedor ANTES de reservar stock.
    let sellerToken: string | null = null;
    if (!priced.isFree) {
      const account = await getMpAccountByOrganizer(admin, event.organizer_id);
      if (!account) {
        throw new CheckoutError("El organizador no tiene Mercado Pago conectado");
      }
      try {
        sellerToken = await getFreshSellerToken(admin, account);
      } catch (err) {
        console.error("Error renovando token de Mercado Pago:", err);
        throw new CheckoutError("La conexión de Mercado Pago del organizador expiró. Debe reconectarla.");
      }
    }

    const kind = priced.isFree ? "free" : "sale";
    const { data: orderId, error: rpcError } = await admin.rpc(
      "create_pending_order",
      orderRpcArgs(quote, buyerAccount, kind, { holderName: `${identity.firstName} ${identity.lastName}` })
    );

    if (rpcError || !orderId) {
      const friendly = rpcError ? friendlyRpcError(rpcError.message, quote.ticketTypes) : null;
      if (friendly) throw friendly;
      console.error("create_pending_order falló:", rpcError);
      throw new CheckoutError("No se pudo crear la orden", 500);
    }

    // Se guardan los datos de quien compra y de cada entrada (tablas solo del servidor) ANTES de
    // aprobar la orden, así existen cuando se emiten las entradas. Si no se pueden guardar,
    // se borran los datos a medias, se cancela la orden y se libera el cupo.
    const { error: attendeesError } = await admin.from("order_attendees").insert(
      attendees.map((a) => ({
        order_id: orderId,
        ticket_type_id: a.ticketTypeId,
        seq: a.seq,
        event_id: event.id,
        first_name: a.firstName,
        last_name: a.lastName,
        document_type: a.documentType,
        document: a.document,
      }))
    );
    const { error: detailsError } = attendeesError
      ? { error: null }
      : await admin.from("order_buyer_details").insert({
          order_id: orderId,
          first_name: identity.firstName,
          last_name: identity.lastName,
          document_type: identity.documentType,
          document: identity.document,
          phone: identity.phone,
        });
    if (attendeesError || detailsError) {
      console.error("No se pudieron guardar los datos de identidad:", attendeesError ?? detailsError);
      await admin.from("order_attendees").delete().eq("order_id", orderId);
      await admin.from("order_buyer_details").delete().eq("order_id", orderId);
      await admin.rpc("fail_order", { p_order_id: orderId, p_new_status: "cancelled" });
      throw new CheckoutError("No pudimos registrar tus datos. Intenta de nuevo.", 500);
    }

    // Camino gratis: sin Mercado Pago, se aprueba y se emiten las entradas de inmediato.
    if (priced.isFree) {
      const { error: approveError } = await admin.rpc("approve_order", {
        p_order_id: orderId,
        p_payment_id: null,
      });
      if (approveError) {
        console.error("approve_order (gratis) falló:", approveError);
        await admin.rpc("fail_order", { p_order_id: orderId, p_new_status: "cancelled" });
        throw new CheckoutError("No se pudo confirmar tu inscripción. Intenta de nuevo.", 500);
      }
      await deliverOrderEmail(admin, orderId);
      return NextResponse.json({ redirectUrl: `${site}/mis-entradas?order=${orderId}` });
    }

    const { data: orderRow } = await admin.from("orders").select("reserved_until").eq("id", orderId).single();

    try {
      const preference = await createMpPreference({
        organizerAccessToken: sellerToken!,
        // Los ítems de $0 no se mandan a MP (rechaza unit_price 0); el total cobrado es el mismo.
        items: priced.lines
          .filter((l) => l.unitFinalPrice > 0)
          .map((l) => ({
            title: `${event.title} — ${quote.ticketTypes.get(l.ticketTypeId)!.name}`,
            quantity: l.quantity,
            unit_price: calculateFees(l.unitFinalPrice).totalAmount,
            currency_id: "CLP",
          })),
        marketplaceFee: priced.ancFeeAmount,
        externalReference: orderId,
        payerEmail: buyerAccount.email,
        // Con cuenta: "Mis entradas". Compra directa: página segura con el enlace firmado.
        successUrl: isGuest ? `${site}${orderLinkPath(orderId)}` : `${site}/mis-entradas?order=${orderId}`,
        failureUrl: `${site}/${event.slug}?checkout=failed`,
        pendingUrl: isGuest ? `${site}${orderLinkPath(orderId)}` : `${site}/mis-entradas?order=${orderId}`,
        notificationUrl: `${site}/api/webhooks/mercadopago`,
        expirationDateTo: orderRow?.reserved_until ?? undefined,
      });

      await admin.from("orders").update({ mp_preference_id: preference.id }).eq("id", orderId);
      return NextResponse.json({ initPoint: preference.init_point });
    } catch (err) {
      console.error("Error creando preferencia MP:", err);
      await admin.rpc("fail_order", { p_order_id: orderId, p_new_status: "cancelled" });
      throw new CheckoutError("No se pudo iniciar el pago con Mercado Pago", 502);
    }
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Error en checkout:", err);
    return NextResponse.json({ error: "Error inesperado" }, { status: 500 });
  }
}
