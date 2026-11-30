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
import { validateGuestBuyer, type GuestBuyer } from "@/lib/guest-buyer";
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

  // Compra directa: sin sesión, el navegador manda los datos de quien compra en `guest`.
  const guestRaw = body.guest && typeof body.guest === "object" ? (body.guest as Record<string, unknown>) : null;
  if (!loggedIn && !guestRaw) {
    return NextResponse.json({ error: LOGIN_REQUIRED }, { status: 401 });
  }
  // Campo trampa que una persona nunca ve ni llena: si viene con algo, es un bot.
  if (guestRaw && typeof guestRaw.website === "string" && guestRaw.website.trim() !== "") {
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
    let buyer: { id: string | null; email: string };
    let guest: GuestBuyer | null = null;
    if (loggedIn) {
      buyer = { id: user!.id, email: user!.email! };
    } else {
      const mode = await readCheckoutMode(admin, event.organizer_id);
      const first = decideBuyerAccess({ loggedIn: false, hasGuestPayload: true, mode, isFree: priced.isFree, pendingForEmail: 0 });
      if (!first.ok) return NextResponse.json({ error: first.error }, { status: first.status });

      const parsed = validateGuestBuyer(guestRaw);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });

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

      guest = parsed.value;
      buyer = { id: null, email: guest.email };
    }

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
      orderRpcArgs(quote, buyer, kind, guest ? { holderName: `${guest.firstName} ${guest.lastName}` } : {})
    );

    if (rpcError || !orderId) {
      const friendly = rpcError ? friendlyRpcError(rpcError.message, quote.ticketTypes) : null;
      if (friendly) throw friendly;
      console.error("create_pending_order falló:", rpcError);
      throw new CheckoutError("No se pudo crear la orden", 500);
    }

    // Compra directa: se guardan los datos de quien compra (tabla solo del servidor).
    // Si no se pueden guardar, se cancela la orden y se libera el cupo.
    if (guest) {
      const { error: detailsError } = await admin.from("order_buyer_details").insert({
        order_id: orderId,
        first_name: guest.firstName,
        last_name: guest.lastName,
        document_type: guest.documentType,
        document: guest.document,
        phone: guest.phone,
      });
      if (detailsError) {
        console.error("No se pudieron guardar los datos del comprador:", detailsError);
        await admin.rpc("fail_order", { p_order_id: orderId, p_new_status: "cancelled" });
        throw new CheckoutError("No pudimos registrar tus datos. Intenta de nuevo.", 500);
      }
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
        payerEmail: buyer.email,
        // Con cuenta: "Mis entradas". Compra directa: página segura con el enlace firmado.
        successUrl: guest ? `${site}${orderLinkPath(orderId)}` : `${site}/mis-entradas?order=${orderId}`,
        failureUrl: `${site}/${event.slug}?checkout=failed`,
        pendingUrl: guest ? `${site}${orderLinkPath(orderId)}` : `${site}/mis-entradas?order=${orderId}`,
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
