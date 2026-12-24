/**
 * Planes de TIDO: una sola fuente para precios y contenido. Cada plan incluye el anterior.
 * El cargo de servicio de las entradas es el mismo en todos (src/lib/fees.ts); los pagados suman una cuota fija.
 *
 * Gratis trae todo lo de entradas, sin límites (decisión del dueño, 24-dic-2026).
 * OJO: ningún plan pagado se puede contratar todavía y sus precios son una propuesta. Falta construir la caja en
 * celular y tablet, la conexión con las máquinas en modo PDV (ya funciona en Playroom), guardarropía y cocina.
 * El plan Smart (la app dentro de la máquina) queda fuera hasta que responda Mercado Pago.
 */
export type PaidPlan = {
  id: "caja" | "full";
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
    blurb: "Vende en la barra desde un celular o tablet, y cobra con la máquina que ya tienes.",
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
    blurb: "Todo tu evento conectado: vendes desde cualquier equipo y la máquina cobra e imprime.",
    eventPrice: 89_990,
    monthPrice: 129_990,
    devices: 5,
    deviceLabel: "equipos",
    plus: "Todo lo de Caja, y además:",
    features: [
      "Tus máquinas Point conectadas: el monto llega solo",
      "Voucher para la barra, impreso al aprobar el pago",
      "Vende desde cualquier equipo, también computador",
      "Terminal de guardarropía, con ticket para cada prenda",
      "Terminal de cocina, con los pedidos en orden",
      "Ventas por área y por hora",
    ],
  },
];
