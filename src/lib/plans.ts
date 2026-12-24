/**
 * Planes de TIDO Tickets: una sola fuente para precios y límites. El cargo de servicio es el
 * mismo en todos (src/lib/fees.ts); Pro le suma una cuota fija, por evento o al mes.
 *
 * OJO: Pro todavía no se puede pagar y los límites de Gratis todavía no se aplican.
 */
export const PRO_EVENT_PRICE = 14_990;
export const PRO_MONTH_PRICE = 24_990;

/** Lo que Gratis trae de prueba en cada evento. */
export const FREE_LIMITS = { courtesies: 10, discountCodes: 1, ambassadors: 1 } as const;

/** Cuántas entradas extra pagan el plan Pro de un evento. */
export function ticketsToPayPro(ticketPrice: number): number {
  return Math.ceil(PRO_EVENT_PRICE / ticketPrice);
}

/** Desde cuántos eventos al mes conviene la mensualidad. */
export const EVENTS_FOR_MONTHLY = Math.floor(PRO_MONTH_PRICE / PRO_EVENT_PRICE) + 1;

export const PLAN_ROWS: { feature: string; free: string | boolean; pro: string | boolean }[] = [
  { feature: "Eventos y entradas", free: "Sin límite", pro: "Sin límite" },
  { feature: "Pago directo a tu Mercado Pago", free: true, pro: true },
  { feature: "Página con los colores de tu flyer", free: true, pro: true },
  { feature: "Escáner QR, también sin internet", free: true, pro: true },
  { feature: "Personas en la puerta", free: "Sin límite", pro: "Sin límite" },
  { feature: "Panel de ventas e ingresos", free: true, pro: true },
  { feature: "Descarga de asistentes", free: true, pro: true },
  { feature: "Avisos si el evento cambia", free: true, pro: true },
  { feature: "Embajadores por evento", free: String(FREE_LIMITS.ambassadors), pro: "Sin límite" },
  { feature: "Códigos de descuento por evento", free: String(FREE_LIMITS.discountCodes), pro: "Sin límite" },
  { feature: "Cortesías por evento", free: String(FREE_LIMITS.courtesies), pro: "Sin límite" },
  { feature: "Tu logo en la página", free: false, pro: true },
  { feature: "Correos con tu marca", free: false, pro: true },
];
