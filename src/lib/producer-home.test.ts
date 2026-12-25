import { describe, expect, it } from "vitest";
import {
  activity,
  agenda,
  chileWeek,
  currentTier,
  daysUntilText,
  eventInstant,
  occupancy,
  pickNextEvent,
  salesClock,
  shortName,
  timeAgo,
  todayLabel,
  weekSales,
  type HomeEvent,
  type HomeOrder,
  type HomeTier,
} from "./producer-home";

// Miércoles 9 de diciembre de 2026, 17:00 en Chile (UTC-3 en verano).
const NOW = Date.parse("2026-12-09T20:00:00Z");

const order = (over: Partial<HomeOrder>): HomeOrder => ({
  id: "o1",
  event_id: "e1",
  created_at: "2026-12-09T19:58:00Z",
  holder_name: "camila andrea rojas",
  kind: "sale",
  order_items: [{ ticket_type_id: "t2", quantity: 2, unit_base_price: "8500" }],
  ...over,
});

const event = (over: Partial<HomeEvent>): HomeEvent => ({
  id: "e1",
  title: "ACRUX 23",
  slug: "acrux-23",
  event_date: "2026-12-19T02:00:00Z",
  venue: "Club Chocolate",
  image_url: null,
  status: "published",
  ...over,
});

const tier = (over: Partial<HomeTier>): HomeTier => ({
  id: "t1",
  event_id: "e1",
  name: "Tanda 1",
  base_price: 7000,
  quantity: 30,
  sold_count: 30,
  reserved_count: 0,
  sales_start: null,
  sales_end: null,
  paused: false,
  ...over,
});

describe("weekSales", () => {
  it("suma los últimos 7 días de Chile y compara con los 7 anteriores", () => {
    const orders = [
      order({ id: "a" }), // hoy: 17.000
      order({ id: "b", created_at: "2026-12-03T12:00:00Z" }), // hace 6 días: 17.000
      order({ id: "c", created_at: "2026-12-01T12:00:00Z" }), // semana anterior
      order({ id: "d", created_at: "2026-11-20T12:00:00Z" }), // fuera de rango
    ];
    const w = weekSales(orders, NOW);
    expect(w.total).toBe(34_000);
    expect(w.previous).toBe(17_000);
    expect(w.change).toBe(100);
    expect(w.days).toHaveLength(7);
    expect(w.days[6]).toBe(17_000);
    expect(w.days[0]).toBe(17_000);
    expect(w.tickets).toBe(4);
  });

  it("usa el día de Chile, no el de UTC", () => {
    // 10 dic 01:00 UTC = 9 dic 22:00 en Chile: cuenta como hoy.
    const w = weekSales([order({ created_at: "2026-12-10T01:00:00Z" })], Date.parse("2026-12-10T02:00:00Z"));
    expect(w.days[6]).toBe(17_000);
  });

  it("sin semana anterior no inventa un porcentaje", () => {
    expect(weekSales([order({})], NOW).change).toBeNull();
  });
});

describe("pickNextEvent", () => {
  it("prefiere el publicado más cercano, ignora cancelados y pasados", () => {
    const list = [
      event({ id: "old", event_date: "2026-12-01T02:00:00Z" }),
      event({ id: "draft", status: "draft", event_date: "2026-12-12T02:00:00Z" }),
      event({ id: "cancel", status: "cancelled", event_date: "2026-12-11T02:00:00Z" }),
      event({ id: "pub", event_date: "2026-12-19T02:00:00Z" }),
    ];
    expect(pickNextEvent(list, NOW)?.id).toBe("pub");
  });

  it("sigue mostrando el evento mientras ocurre", () => {
    expect(pickNextEvent([event({ event_date: "2026-12-09T18:00:00Z" })], NOW)?.id).toBe("e1");
  });

  it("sin publicados, el borrador más cercano; sin nada, null", () => {
    expect(pickNextEvent([event({ status: "draft" })], NOW)?.id).toBe("e1");
    expect(pickNextEvent([], NOW)).toBeNull();
  });
});

describe("fechas", () => {
  it("cuenta días de calendario de Chile", () => {
    expect(daysUntilText("2026-12-19T02:00:00Z", NOW)).toBe("En 9 días");
    expect(daysUntilText("2026-12-10T02:00:00Z", NOW)).toBe("Hoy");
    expect(daysUntilText("2026-12-10T15:00:00Z", NOW)).toBe("Mañana");
  });

  it("arma la semana de lunes a domingo con hoy marcado", () => {
    const w = chileWeek(NOW);
    expect(w.map((d) => d.day)).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(w.find((d) => d.today)?.weekday).toBe("Mié");
  });

  it("escribe hoy y hace cuánto", () => {
    expect(todayLabel(NOW)).toBe("Miércoles 9 dic");
    expect(timeAgo("2026-12-09T19:58:00Z", NOW)).toBe("hace 2 min");
    expect(timeAgo("2026-12-09T17:00:00Z", NOW)).toBe("hace 3 h");
  });
});

describe("eventInstant", () => {
  it("lee la hora de pared guardada como UTC y la pasa al instante real de Chile", () => {
    // 18 dic 23:00 de pared (verano, UTC-3) = 19 dic 02:00 UTC.
    expect(eventInstant("2026-12-18T23:00:00+00:00")).toBe("2026-12-19T02:00:00.000Z");
    // Invierno (UTC-4).
    expect(eventInstant("2026-07-10T21:00:00+00:00")).toBe("2026-07-11T01:00:00.000Z");
    expect(eventInstant("no-es-fecha")).toBe("no-es-fecha");
  });
});

describe("tandas", () => {
  it("ocupación y tanda en venta", () => {
    const tiers = [tier({}), tier({ id: "t2", name: "Tanda 2", sold_count: 15 }), tier({ id: "t3", name: "Tanda 3", sold_count: 0, quantity: 40, sales_start: "2026-12-12T03:00:00Z" })];
    expect(occupancy(tiers)).toEqual({ sold: 45, total: 100, percent: 45 });
    expect(currentTier(tiers, NOW)?.id).toBe("t2");
    expect(occupancy([])).toEqual({ sold: 0, total: 0, percent: 0 });
  });
});

describe("agenda", () => {
  it("junta evento, aperturas y cierres próximos en orden", () => {
    const items = agenda(
      [event({})],
      [tier({ id: "t2", name: "Tanda 2", sales_end: "2026-12-12T21:00:00Z" }), tier({ id: "t3", name: "Tanda 3", sales_start: "2026-12-12T21:00:01Z" })],
      NOW,
    );
    expect(items.map((i) => i.title)).toEqual(["Cierra Tanda 2", "Abre Tanda 3", "ACRUX 23"]);
  });

  it("deja fuera lo cancelado y lo lejano", () => {
    expect(agenda([event({ status: "cancelled" })], [], NOW)).toEqual([]);
    expect(agenda([event({ event_date: "2027-02-01T02:00:00Z" })], [], NOW)).toEqual([]);
  });
});

describe("activity", () => {
  it("muestra la venta con tanda, nombre corto y monto, y las tandas agotadas", () => {
    const items = activity([order({})], [tier({}), tier({ id: "t2", name: "Tanda 2", sold_count: 3 })], [event({})], NOW);
    expect(items[0]).toMatchObject({ title: "Nueva venta", detail: "2 × Tanda 2 · Camila R.", when: "hace 2 min", amount: 17_000 });
    expect(items[1]).toMatchObject({ title: "Tanda 1 agotada", tone: "warn" });
  });

  it("las cortesías no muestran monto", () => {
    expect(activity([order({ kind: "courtesy" })], [], [], NOW)[0]).toMatchObject({ title: "Cortesía enviada", amount: null });
  });

  it("nombre corto", () => {
    expect(shortName("  ana ")).toBe("Ana");
    expect(shortName(null)).toBeNull();
  });
});

describe("salesClock", () => {
  it("junta entradas y barra por hora de Chile, hoy y en 7 días", () => {
    const c = salesClock(
      [
        order({}), // hoy a las 16:58
        order({ id: "o2", created_at: "2026-12-09T02:30:00Z" }), // ayer a las 23:30 en Chile
        order({ id: "o3", kind: "courtesy" }),
        order({ id: "o4", created_at: "2026-12-02T20:00:00Z" }), // hace 7 días: queda fuera
      ],
      [
        { day: "2026-12-08", hour: 23, count: 3, total: 9_000 },
        { day: "2026-12-01", hour: 1, count: 1, total: 5_000 },
      ],
      NOW,
    );
    expect(c.today).toEqual({ tickets: 17_000, bar: 0, count: 1, hours: [{ hour: 16, tickets: 17_000, bar: 0, count: 1 }] });
    expect(c.week).toMatchObject({ tickets: 34_000, bar: 9_000, count: 5 });
    expect(c.week.hours.map((h) => [h.hour, h.tickets, h.bar])).toEqual([[16, 17_000, 0], [23, 17_000, 9_000]]);
    expect(c.days.map((d) => d.total)).toEqual([0, 0, 0, 0, 0, 26_000, 17_000]);
    expect(c.days[6].weekday).toBe("Mié");
  });
});
