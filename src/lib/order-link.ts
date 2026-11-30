import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Enlace seguro a una compra directa (/compra/{id}?t={firma}). Quien compra sin
 * cuenta no tiene "Mis entradas": con este enlace ve sus entradas apenas paga.
 * La firma es un HMAC del id de la orden con un secreto del servidor (el mismo
 * MP_WEBHOOK_SECRET, con una etiqueta propia para que no sirva para otra cosa).
 * Sin el secreto configurado no se puede firmar: la compra directa falla cerrada.
 */
function key(): string {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) throw new Error("Falta MP_WEBHOOK_SECRET para firmar el enlace de la compra");
  return secret;
}

function sign(orderId: string): string {
  return createHmac("sha256", key()).update(`guest-order:${orderId}`).digest("base64url").slice(0, 32);
}

export function signOrderLink(orderId: string): string {
  return sign(orderId);
}

export function verifyOrderLink(orderId: string, token: string | null | undefined): boolean {
  if (!token || typeof token !== "string" || token.length !== 32) return false;
  try {
    const a = Buffer.from(sign(orderId));
    const b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function orderLinkPath(orderId: string): string {
  return `/compra/${orderId}?t=${signOrderLink(orderId)}`;
}
