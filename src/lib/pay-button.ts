/**
 * Texto del botón principal de la compra. Corto, con la acción y el monto (sin
 * nombrar a Mercado Pago): quien compra ve cuánto va a pagar antes de tocar.
 */
export type PayButtonState = {
  loading: boolean;
  isFree: boolean;
  anyOnSale: boolean;
  totalQty: number;
  /** Puede comprar ya: tiene sesión, o la productora permite compra directa y no es gratis. */
  canProceed: boolean;
  /** Total a pagar en pesos (con cargo por servicio y descuento). */
  totalAmount: number;
};

const clp = (n: number) => `$${n.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`;

export function payButtonLabel(s: PayButtonState): string {
  if (s.loading) return s.isFree ? "Reservando tus entradas…" : "Abriendo el pago…";
  if (!s.anyOnSale) return "Venta no disponible";
  if (!s.canProceed) return s.isFree ? "Inicia sesión para reservar gratis" : "Inicia sesión para comprar";
  if (s.totalQty === 0) return "Elige tus entradas";
  return s.isFree ? "Reservar gratis" : `Ir a pagar · ${clp(s.totalAmount)}`;
}
