import type { Query } from "./core";

/** Lo que vendió la caja en cada evento, para ponerlo junto a las entradas. Sin propinas, anuladas ni demostraciones. */
export type EventTotal = { eventId: string; count: number; total: number; tips: number };

const REAL = `from pos.sales s join pos.businesses b on b.id = s.business_id join pos.devices d on d.id = s.device_id
  where b.owner_id = $1 and not d.demo and not exists (select 1 from pos.voids v where v.sale_id = s.id)`;

export const eventTotals = (query: Query, producer: string, events: string[]) =>
  events.length === 0
    ? Promise.resolve<EventTotal[]>([])
    : query<EventTotal>(
        `select s.event_id "eventId", count(*)::int "count", sum(s.subtotal)::float8 total, sum(s.tip)::float8 tips ${REAL} and s.event_id = any($2::uuid[]) group by 1`,
        [producer, events],
      );

/** Vendido por la productora en los últimos [days] días, con o sin evento. */
export async function recentTotal(query: Query, producer: string, days: number): Promise<number> {
  const [row] = await query<{ total: number }>(
    `select coalesce(sum(s.subtotal), 0)::float8 total ${REAL} and s.sold_at > now() - make_interval(days => $2)`, [producer, days]);
  return row.total;
}

export type EventBar = EventTotal & { products: { name: string; quantity: number; total: number }[]; points: { name: string; count: number; total: number }[] };

/** El detalle de la barra en un evento. Null si no se ha vendido nada. */
export async function eventBar(query: Query, producer: string, event: string): Promise<EventBar | null> {
  const [totals] = await eventTotals(query, producer, [event]);
  if (!totals) return null;
  const [products, points] = await Promise.all([
    query<EventBar["products"][number]>(
      `select l.name, sum(l.quantity)::int quantity, sum(l.quantity * l.unit_price::bigint)::float8 total from pos.sale_lines l
       where l.sale_id in (select s.id ${REAL} and s.event_id = $2) group by 1 order by 3 desc, 1 limit 8`, [producer, event]),
    query<EventBar["points"][number]>(
      `select (select p.name from pos.points p where p.id = s.point_id) "name", count(*)::int "count", sum(s.subtotal)::float8 total ${REAL} and s.event_id = $2 group by s.point_id order by 3 desc`, [producer, event]),
  ]);
  return { ...totals, products, points };
}
