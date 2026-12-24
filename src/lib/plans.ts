/**
 * Planes de TIDO: una sola fuente para precios y contenido. Cada plan incluye el anterior.
 * El cargo de servicio de las entradas es el mismo en todos (src/lib/fees.ts); los pagados suman una cuota fija.
 *
 * Gratis trae todo lo de entradas, sin límites (decisión del dueño, 24-dic-2026).
 * OJO: ningún plan pagado se puede contratar todavía y sus precios son una propuesta. Falta construir la caja en
 * celular y tablet, guardarropía y cocina; Smart espera la aprobación de Mercado Pago.
 */
export type PaidPlan = {
  id: "caja" | "full" | "smart";
  name: string;
  blurb: string;
  /** Pesos chilenos, IVA incluido. */
  eventPrice: number;
  monthPrice: number;
  /** Cuántos equipos se pueden conectar, y de qué tipo. El equipo no va incluido. */
  devices: number;
  deviceLabel: string;
  plus: string;
  features: string[];
};

/** Por cada equipo sobre los del plan, por evento o por mes. */
export const EXTRA_DEVICE_PRICE = 14_990;

export const FREE_FEATURES = [
  "Eventos y entradas sin límite",
  "Embajadores, descuentos y cortesías sin límite",
  "Página con los colores de tu flyer y tu logo",
  "Correos con tu marca",
  "Escáner QR con tu equipo de puerta",
  "Ventas, ingresos y lista de asistentes",
];

export const PAID_PLANS: PaidPlan[] = [
  {
    id: "caja",
    name: "Caja",
    blurb: "Vende en la barra desde un celular o tablet.",
    eventPrice: 39_990,
    monthPrice: 59_990,
    devices: 2,
    deviceLabel: "cajas",
    plus: "Todo lo de Gratis, y además:",
    features: [
      "Productos, precios y happy hour",
      "El mismo stock en todas las cajas",
      "Vale con QR para retirar en la barra",
      "Turnos con PIN y cierre de caja",
      "Entradas y barra en un solo panel",
    ],
  },
  {
    id: "full",
    name: "Full",
    blurb: "Suma guardarropía y cocina a la misma cuenta.",
    eventPrice: 69_990,
    monthPrice: 99_990,
    devices: 5,
    deviceLabel: "terminales",
    plus: "Todo lo de Caja, y además:",
    features: [
      "Terminal de guardarropía, con ticket para cada prenda",
      "Terminal de cocina, con los pedidos en orden",
      "Permisos según el trabajo de cada persona",
      "Ventas por área y por hora",
    ],
  },
  {
    id: "smart",
    name: "Smart",
    blurb: "TIDO instalado dentro de tus máquinas de pago.",
    eventPrice: 119_990,
    monthPrice: 169_990,
    devices: 5,
    deviceLabel: "máquinas",
    plus: "Todo lo de Full, y además:",
    features: [
      "Smart App en tu Mercado Pago Point Smart",
      "Pide, cobra e imprime en un solo equipo",
      "Sin digitar el monto en otra máquina",
      "Ayuda para dejar listas tus máquinas",
    ],
  },
];
