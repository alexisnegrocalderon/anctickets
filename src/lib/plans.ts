/**
 * Planes de TIDO Tickets: una sola fuente para precios y límites. El cargo de servicio es el
 * mismo en todos (src/lib/fees.ts); Pro le suma una cuota fija, por evento o al mes.
 *
 * Embajadores, descuentos y cortesías van sin límite en todos los planes (decisión del dueño, 24-dic-2026).
 * OJO: Pro todavía no se puede pagar. De sus funciones solo existen el logo y los correos con marca,
 * y hoy están abiertos a todas las productoras; el resto hay que construirlo antes de cobrar.
 */
export const PRO_EVENT_PRICE = 14_990;
export const PRO_MONTH_PRICE = 24_990;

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
  { feature: "Embajadores con su enlace", free: "Sin límite", pro: "Sin límite" },
  { feature: "Códigos de descuento", free: "Sin límite", pro: "Sin límite" },
  { feature: "Cortesías", free: "Sin límite", pro: "Sin límite" },
  { feature: "Tu logo en la página", free: false, pro: true },
  { feature: "Correos con tu marca", free: false, pro: true },
  { feature: "Recordatorio antes del evento", free: false, pro: true },
  { feature: "Lista de espera", free: false, pro: true },
  { feature: "Medición de anuncios", free: false, pro: true },
  { feature: "Ventas por hora y por origen", free: false, pro: true },
];
