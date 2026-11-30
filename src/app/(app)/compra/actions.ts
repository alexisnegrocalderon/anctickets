"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { deliverOrderEmail } from "@/lib/orders";
import { verifyOrderLink } from "@/lib/order-link";
import type { Order } from "@/lib/database.types";

export interface GuestResendResult {
  ok: boolean;
  message: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reenvía el correo con las entradas de una compra directa. Se autoriza con el
 * enlace firmado de la compra (no hay sesión). Un reenvío por minuto y orden.
 */
export async function resendGuestOrderEmail(orderId: string, token: string): Promise<GuestResendResult> {
  if (!UUID_RE.test(orderId) || !verifyOrderLink(orderId, token)) {
    return { ok: false, message: "Este enlace no es válido." };
  }

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("*").eq("id", orderId).maybeSingle<Order>();
  if (!order) return { ok: false, message: "Compra no encontrada." };
  if (order.status !== "approved") return { ok: false, message: "La compra aún no está confirmada." };

  if (order.email_sent_at && Date.now() - new Date(order.email_sent_at).getTime() < 60_000) {
    return { ok: false, message: "Acabamos de enviar el correo. Espera un minuto e intenta de nuevo." };
  }

  const sent = await deliverOrderEmail(admin, orderId, { force: true });
  return sent
    ? { ok: true, message: `Enviamos tus entradas a ${order.buyer_email}` }
    : { ok: false, message: "No pudimos enviar el correo. Intenta de nuevo en unos minutos." };
}
