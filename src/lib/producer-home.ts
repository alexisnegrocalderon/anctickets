/**
 * Inicio del panel de la productora: cálculos puros (sin base de datos) para el
 * saludo, las ventas de la semana, el próximo evento, la agenda y la actividad.
 * Los días se cuentan en hora de Chile.
 */
import { addDays, chileDayKey } from "@/lib/admin-stats";
import { tierStatus, type TierLike } from "@/lib/tiers";

const TZ = "America/Santiago";
const DAY_MS = 86_400_000;

export interface HomeOrder {
  id: string;
  event_id: string;
  created_at: string;
  holder_name: string | null;
  kind: "sale" | "free" | "courtesy";
  order_items: { ticket_type_id: string; quantity: number; unit_base_price: number | string }[];
}

export interface HomeEvent {
  id: string;
  title: string;
  slug: string;
  event_date: string;
  venue: string | null;
  image_url: string | null;
  status: "draft" | "published" | "cancelled";
}

export interface HomeTier extends TierLike {
  id: string;
  event_id: string;
  name: string;
  base_price: number;
  created_at?: string | null;
}

export { eventInstant } from "@/lib/event-date";

/** Lo que recibe la productora por una orden: precio base de las entradas (mismo cálculo que Entradas). */
export function orderBase(order: Pick<HomeOrder, "order_items">): number {
  return order.order_items.reduce((s, i) => s + i.quantity * Number(i.unit_base_price), 0);
}

export function orderTickets(order: Pick<HomeOrder, "order_items">): number {
  return order.order_items.reduce((s, i) => s + i.quantity, 0);
}

export interface WeekSales {
  /** Últimos 7 días de Chile, hoy incluido. */
  total: number;
  /** Los 7 días anteriores. */
  previous: number;
  /** Variación en % contra la semana anterior; null si la anterior fue 0. */
  change: number | null;
  /** Monto por día, del más antiguo (hace 6 días) a hoy. */
  days: number[];
  tickets: number;
}

export function weekSales(orders: HomeOrder[], now: number): WeekSales {
  const today = chileDayKey(now);
  const keys = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const index = new Map(keys.map((k, i) => [k, i]));
  const byDay = new Array<number>(14).fill(0);
  let tickets = 0;
  for (const o of orders) {
    const i = index.get(chileDayKey(new Date(o.created_at)));
    if (i === undefined) continue;
    byDay[i] += orderBase(o);
    if (i >= 7) tickets += orderTickets(o);
  }
  const days = byDay.slice(7);
  const total = days.reduce((a, b) => a + b, 0);
  const previous = byDay.slice(0, 7).reduce((a, b) => a + b, 0);
  const change = previous > 0 ? Math.round(((total - previous) / previous) * 100) : null;
  return { total, previous, change, days, tickets };
}

export interface HourSales {
  hour: number;
  tickets: number;
  bar: number;
  count: number;
}

export interface PeriodSales {
  tickets: number;
  bar: number;
  /** Ventas pagadas (no entradas gratis ni cortesías). */
  count: number;
  /** Solo las horas con ventas. */
  hours: HourSales[];
}

export interface SalesClock {
  today: PeriodSales;
  week: PeriodSales;
  /** Entradas y barra por día, del más antiguo a hoy. */
  days: { key: string; weekday: string; total: number }[];
}

/** Entradas y barra juntas por hora de Chile, hoy y en los últimos 7 días (hoy incluido). */
export function salesClock(orders: HomeOrder[], bar: { day: string; hour: number; count: number; total: number }[], now: number): SalesClock {
  const today = chileDayKey(now);
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    const weekday = new Date(`${key}T12:00:00Z`).toLocaleDateString("es-CL", { weekday: "short", timeZone: "UTC" }).replace(".", "");
    return { key, weekday: weekday[0].toUpperCase() + weekday.slice(1), total: 0 };
  });
  const byDay = new Map(days.map((d) => [d.key, d]));
  const empty = (): PeriodSales => ({ tickets: 0, bar: 0, count: 0, hours: Array.from({ length: 24 }, (_, hour) => ({ hour, tickets: 0, bar: 0, count: 0 })) });
  const clock = { today: empty(), week: empty() };
  const add = (key: string, hour: number, kind: "tickets" | "bar", total: number, count: number) => {
    const day = byDay.get(key);
    if (!day) return;
    day.total += total;
    for (const p of key === today ? [clock.today, clock.week] : [clock.week]) {
      p[kind] += total;
      p.count += count;
      p.hours[hour][kind] += total;
      p.hours[hour].count += count;
    }
  };
  for (const o of orders) {
    if (o.kind === "sale") add(chileDayKey(new Date(o.created_at)), Number(chileTime(o.created_at).slice(0, 2)), "tickets", orderBase(o), 1);
  }
  for (const b of bar) add(b.day, b.hour, "bar", b.total, b.count);
  for (const p of [clock.today, clock.week]) p.hours = p.hours.filter((h) => h.count > 0);
  return { ...clock, days };
}

/** Próximo evento: el publicado más cercano que aún no termina (hasta 12 h después de empezar); si no hay, el borrador más cercano. */
export function pickNextEvent<E extends HomeEvent>(events: E[], now: number): E | null {
  const upcoming = events
    .filter((e) => e.status !== "cancelled" && new Date(e.event_date).getTime() > now - 12 * 3_600_000)
    .sort((a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime());
  return upcoming.find((e) => e.status === "published") ?? upcoming[0] ?? null;
}

/** Días de calendario de Chile entre hoy y la fecha (0 = hoy, negativo = ya pasó). */
export function daysUntil(iso: string, now: number): number {
  const a = chileDayKey(now);
  const b = chileDayKey(new Date(iso));
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function daysUntilText(iso: string, now: number): string {
  const d = daysUntil(iso, now);
  if (d < 0) return "Ya pasó";
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  return `En ${d} días`;
}

export interface Occupancy {
  sold: number;
  total: number;
  percent: number;
}

export function occupancy(tiers: Pick<TierLike, "quantity" | "sold_count">[]): Occupancy {
  const sold = tiers.reduce((s, t) => s + t.sold_count, 0);
  const total = tiers.reduce((s, t) => s + t.quantity, 0);
  return { sold, total, percent: total > 0 ? Math.min(100, Math.round((sold / total) * 100)) : 0 };
}

/** La tanda que se está vendiendo ahora (la primera en venta); si ninguna, null. */
export function currentTier<T extends HomeTier>(tiers: T[], now: number): T | null {
  return tiers.find((t) => tierStatus(t, now) === "on_sale") ?? null;
}

/** Semana de Chile (lunes a domingo) que contiene `now`. */
export function chileWeek(now: number): { key: string; day: number; weekday: string; today: boolean }[] {
  const today = chileDayKey(now);
  const [y, m, d] = today.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = lunes
  const names = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  return names.map((weekday, i) => {
    const key = addDays(today, i - dow);
    return { key, day: Number(key.slice(8)), weekday, today: key === today };
  });
}

export interface AgendaItem {
  at: string;
  kind: "event" | "tier_start" | "tier_end";
  title: string;
  detail: string;
  eventId: string;
}

/** Lo que viene en los próximos `days` días: eventos, aperturas y cierres de tandas. */
export function agenda(events: HomeEvent[], tiers: HomeTier[], now: number, days = 14, limit = 4): AgendaItem[] {
  const until = now + days * DAY_MS;
  const live = new Map(events.filter((e) => e.status !== "cancelled").map((e) => [e.id, e]));
  const items: AgendaItem[] = [];
  const inRange = (iso: string | null): iso is string => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= now && t <= until;
  };
  for (const e of live.values()) {
    if (inRange(e.event_date)) {
      items.push({ at: e.event_date, kind: "event", title: e.title, detail: e.venue ?? "Evento", eventId: e.id });
    }
  }
  for (const t of tiers) {
    const e = live.get(t.event_id);
    if (!e) continue;
    if (inRange(t.sales_start)) items.push({ at: t.sales_start, kind: "tier_start", title: `Abre ${t.name}`, detail: e.title, eventId: e.id });
    if (inRange(t.sales_end)) items.push({ at: t.sales_end, kind: "tier_end", title: `Cierra ${t.name}`, detail: e.title, eventId: e.id });
  }
  return items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()).slice(0, limit);
}

/** "hace 2 min", "hace 3 h", "ayer", "hace 4 días", "12 dic". */
export function timeAgo(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = daysUntil(iso, now) * -1;
  if (d <= 1) return "ayer";
  if (d < 7) return `hace ${d} días`;
  return new Date(iso).toLocaleDateString("es-CL", { timeZone: TZ, day: "numeric", month: "short" });
}

/** Solo el primer nombre y la inicial del apellido: "Camila R.". */
export function shortName(full: string | null | undefined): string | null {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const first = parts[0][0].toUpperCase() + parts[0].slice(1).toLowerCase();
  return parts.length > 1 ? `${first} ${parts[parts.length - 1][0].toUpperCase()}.` : first;
}

export interface ActivityItem {
  id: string;
  tone: "ok" | "warn";
  title: string;
  detail: string;
  when: string;
  amount: number | null;
}

const KIND_TITLE: Record<HomeOrder["kind"], string> = { sale: "Nueva venta", free: "Nueva inscripción", courtesy: "Cortesía enviada" };

/** Últimas compras y tandas agotadas de los eventos que vienen, de lo más nuevo a lo más antiguo. */
export function activity(
  recent: HomeOrder[],
  tiers: HomeTier[],
  events: HomeEvent[],
  now: number,
  limit = 4,
): ActivityItem[] {
  const tierName = new Map(tiers.map((t) => [t.id, t.name]));
  const eventTitle = new Map(events.map((e) => [e.id, e.title]));
  const items: (ActivityItem & { ts: number })[] = recent.map((o) => {
    const qty = orderTickets(o);
    const names = [...new Set(o.order_items.map((i) => tierName.get(i.ticket_type_id)).filter(Boolean))];
    const what = `${qty} × ${names.length === 1 ? names[0] : "entradas"}`;
    const who = shortName(o.holder_name);
    return {
      id: o.id,
      ts: new Date(o.created_at).getTime(),
      tone: "ok",
      title: KIND_TITLE[o.kind] ?? "Nueva venta",
      detail: [what, who ?? eventTitle.get(o.event_id)].filter(Boolean).join(" · "),
      when: timeAgo(o.created_at, now),
      amount: o.kind === "sale" ? orderBase(o) : null,
    };
  });
  const upcoming = new Set(events.filter((e) => e.status === "published" && new Date(e.event_date).getTime() > now).map((e) => e.id));
  for (const t of tiers) {
    if (!upcoming.has(t.event_id) || t.quantity <= 0 || t.sold_count < t.quantity) continue;
    items.push({
      id: `sold-${t.id}`,
      ts: 0,
      tone: "warn",
      title: `${t.name} agotada`,
      detail: `${t.sold_count} de ${t.quantity} · ${eventTitle.get(t.event_id) ?? ""}`.replace(/ · $/, ""),
      when: "",
      amount: null,
    });
  }
  return items
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit)
    .map((i) => ({ id: i.id, tone: i.tone, title: i.title, detail: i.detail, when: i.when, amount: i.amount }));
}

/** "Martes 9 dic" en hora de Chile. */
export function todayLabel(now: number): string {
  const text = new Date(now).toLocaleDateString("es-CL", { timeZone: TZ, weekday: "long", day: "numeric", month: "short" });
  return text.charAt(0).toUpperCase() + text.slice(1).replace(",", "").replace(/\.$/, "");
}

/** "Diciembre 2026". */
export function monthLabel(now: number): string {
  const text = new Date(now).toLocaleDateString("es-CL", { timeZone: TZ, month: "long", year: "numeric" }).replace(" de ", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "18:00" en hora de Chile. */
export function chileTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

/** "Vie 18 dic". */
export function chileShortDate(iso: string): string {
  const text = new Date(iso).toLocaleDateString("es-CL", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
  return text.charAt(0).toUpperCase() + text.slice(1).replace(",", "").replace(/\./g, "");
}

export const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;
