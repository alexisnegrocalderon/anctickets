/**
 * Plantillas de entradas para crear un evento en un toque. Son lógica pura: a
 * partir del precio y el cupo que pone la productora devuelven tandas listas
 * (mismo formato que el formulario de tandas), que luego se guardan con las
 * acciones de siempre. Nada aquí toca la base de datos.
 *
 * Las fechas de venta de las tandas escalonadas se calculan entre "ahora" y el
 * inicio del evento, y siempre se pueden editar después, tanda por tanda.
 */
import { chileLocalToIso, isoToChileInput } from "@/lib/datetime";
import type { TierDraft } from "@/components/dashboard/tier-fields";

export type TemplateId = "tandas" | "unica" | "gratis";

export interface TicketTemplate {
  id: TemplateId;
  title: string;
  blurb: string;
  /** ¿Pide precio? (la plantilla gratis no.) */
  needsPrice: boolean;
}

export const TICKET_TEMPLATES: TicketTemplate[] = [
  {
    id: "tandas",
    title: "Preventa 1, Preventa 2 y General",
    blurb: "Las tres tandas de siempre. Tú pones el precio General y el cupo total; el resto lo armamos.",
    needsPrice: true,
  },
  {
    id: "unica",
    title: "Una sola entrada",
    blurb: "Una entrada General a un precio, sin tandas.",
    needsPrice: true,
  },
  {
    id: "gratis",
    title: "Entrada gratis con registro",
    blurb: "Gratis, pero cada persona deja su nombre y correo. Ideal para controlar el aforo.",
    needsPrice: false,
  },
];

const HOUR = 60 * 60 * 1000;

/** Redondea al múltiplo más cercano de `step` (nunca baja de `step`). */
function roundTo(value: number, step: number): number {
  return Math.max(step, Math.round(value / step) * step);
}

/** Precios de Preventa 1 y 2 a partir del General: ~70% y ~85%, en pasos de $500 (o $100 si es barato). */
export function tierPrices(general: number): { p1: number; p2: number; general: number } {
  const step = general >= 5000 ? 500 : 100;
  const p1 = Math.min(roundTo(general * 0.7, step), general);
  const p2 = Math.min(Math.max(roundTo(general * 0.85, step), p1), general);
  return { p1, p2, general };
}

/** Reparte el cupo: 30% / 30% / resto. Devuelve null si el cupo es muy chico para tres tandas. */
export function tierQuantities(total: number): [number, number, number] | null {
  if (!Number.isInteger(total) || total < 6) return null;
  const a = Math.floor(total * 0.3);
  const b = Math.floor(total * 0.3);
  return [a, b, total - a - b];
}

/**
 * Corta el tiempo entre ahora y el evento en tres ventanas iguales (redondeadas
 * a la hora, hora de Chile). Devuelve null si falta tiempo (menos de 6 horas):
 * en ese caso las tandas quedan sin fechas, todas a la venta desde ya.
 */
export function tierWindows(nowMs: number, eventDateLocal: string): { cut1: string; cut2: string } | null {
  const eventIso = eventDateLocal ? chileLocalToIso(eventDateLocal) : null;
  if (!eventIso) return null;
  const span = new Date(eventIso).getTime() - nowMs;
  if (!(span >= 6 * HOUR)) return null;
  const cut = (fraction: number) => isoToChileInput(new Date(Math.round((nowMs + span * fraction) / HOUR) * HOUR).toISOString());
  const cut1 = cut(1 / 3);
  const cut2 = cut(2 / 3);
  return cut1 < cut2 ? { cut1, cut2 } : null;
}

export interface TemplateInput {
  price: number;
  quantity: number;
  /** Fecha del evento como valor de datetime-local (hora de Chile). */
  eventDateLocal: string;
  nowMs: number;
}

/** Valida lo que pidió la plantilla. Devuelve el mensaje de error o null. */
export function templateError(id: TemplateId, input: Pick<TemplateInput, "price" | "quantity">): string | null {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) return "Escribe cuántas entradas vas a vender.";
  const template = TICKET_TEMPLATES.find((t) => t.id === id);
  if (template?.needsPrice && (!Number.isInteger(input.price) || input.price < 1)) {
    return "Escribe el precio en pesos (sin puntos ni decimales).";
  }
  if (id === "tandas" && input.quantity < 6) return "Para tres tandas necesitas al menos 6 entradas. Elige \"Una sola entrada\".";
  return null;
}

/** Tandas que arma una plantilla. Asume que `templateError` ya dio null. */
export function buildTemplateTiers(id: TemplateId, input: TemplateInput): TierDraft[] {
  const base = { start: "", end: "", paused: false };

  if (id === "gratis") {
    return [{ ...base, name: "Entrada gratis", price: "0", quantity: String(input.quantity) }];
  }
  if (id === "unica") {
    return [{ ...base, name: "General", price: String(input.price), quantity: String(input.quantity) }];
  }

  const prices = tierPrices(input.price);
  const quantities = tierQuantities(input.quantity);
  if (!quantities) return [{ ...base, name: "General", price: String(input.price), quantity: String(input.quantity) }];
  const windows = tierWindows(input.nowMs, input.eventDateLocal);

  return [
    { ...base, name: "Preventa 1", price: String(prices.p1), quantity: String(quantities[0]), end: windows?.cut1 ?? "" },
    {
      ...base,
      name: "Preventa 2",
      price: String(prices.p2),
      quantity: String(quantities[1]),
      start: windows?.cut1 ?? "",
      end: windows?.cut2 ?? "",
    },
    { ...base, name: "General", price: String(prices.general), quantity: String(quantities[2]), start: windows?.cut2 ?? "" },
  ];
}
