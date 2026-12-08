import { describe, expect, it } from "vitest";
import { buildTemplateTiers, templateError, tierPrices, tierQuantities, tierWindows } from "./ticket-templates";
import { validateTierDates } from "./tiers";

const NOW = Date.UTC(2026, 11, 8, 15, 0, 0); // 8 dic 2026, mediodía en Chile
const EVENT_LOCAL = "2026-12-18T23:00"; // 10 días después

describe("tierPrices", () => {
  it("escalona 70% / 85% / 100% en pasos de $500", () => {
    expect(tierPrices(10000)).toEqual({ p1: 7000, p2: 8500, general: 10000 });
    expect(tierPrices(12000)).toEqual({ p1: 8500, p2: 10000, general: 12000 });
  });
  it("usa pasos de $100 en entradas baratas y nunca supera el General", () => {
    const p = tierPrices(3000);
    expect(p.p1 % 100).toBe(0);
    expect(p.p1).toBeLessThanOrEqual(p.p2);
    expect(p.p2).toBeLessThanOrEqual(p.general);
  });
  it("con precios muy bajos no sube por sobre el General", () => {
    const p = tierPrices(500);
    expect(p.p1).toBeLessThanOrEqual(500);
    expect(p.p2).toBeLessThanOrEqual(500);
  });
});

describe("tierQuantities", () => {
  it("reparte 30/30/resto y suma el cupo exacto", () => {
    expect(tierQuantities(500)).toEqual([150, 150, 200]);
    const q = tierQuantities(101)!;
    expect(q[0] + q[1] + q[2]).toBe(101);
  });
  it("rechaza cupos muy chicos o inválidos", () => {
    expect(tierQuantities(5)).toBeNull();
    expect(tierQuantities(10.5)).toBeNull();
  });
});

describe("tierWindows", () => {
  it("corta el tiempo en tres ventanas ordenadas antes del evento", () => {
    const w = tierWindows(NOW, EVENT_LOCAL)!;
    expect(w.cut1 < w.cut2).toBe(true);
    expect(w.cut2 < EVENT_LOCAL).toBe(true);
  });
  it("sin tiempo suficiente o sin fecha no arma ventanas", () => {
    expect(tierWindows(NOW, "2026-12-08T16:00")).toBeNull();
    expect(tierWindows(NOW, "")).toBeNull();
  });
});

describe("buildTemplateTiers", () => {
  it("tandas: tres tandas con fechas encadenadas y válidas", () => {
    const tiers = buildTemplateTiers("tandas", { price: 10000, quantity: 300, eventDateLocal: EVENT_LOCAL, nowMs: NOW });
    expect(tiers.map((t) => t.name)).toEqual(["Preventa 1", "Preventa 2", "General"]);
    expect(tiers.reduce((sum, t) => sum + Number(t.quantity), 0)).toBe(300);
    expect(tiers[0].start).toBe("");
    expect(tiers[0].end).toBe(tiers[1].start);
    expect(tiers[1].end).toBe(tiers[2].start);
    expect(tiers[2].end).toBe("");
    for (const t of tiers) expect(validateTierDates(t.start, t.end).error).toBeUndefined();
  });
  it("tandas sin tiempo: quedan sin fechas, todas a la venta", () => {
    const tiers = buildTemplateTiers("tandas", { price: 10000, quantity: 300, eventDateLocal: "2026-12-08T16:00", nowMs: NOW });
    expect(tiers.every((t) => t.start === "" && t.end === "")).toBe(true);
  });
  it("unica y gratis", () => {
    const base = { eventDateLocal: EVENT_LOCAL, nowMs: NOW };
    expect(buildTemplateTiers("unica", { ...base, price: 8000, quantity: 120 })).toEqual([
      { name: "General", price: "8000", quantity: "120", start: "", end: "", paused: false },
    ]);
    expect(buildTemplateTiers("gratis", { ...base, price: 0, quantity: 80 })).toEqual([
      { name: "Entrada gratis", price: "0", quantity: "80", start: "", end: "", paused: false },
    ]);
  });
});

describe("templateError", () => {
  it("pide cupo y precio cuando corresponde", () => {
    expect(templateError("unica", { price: 0, quantity: 100 })).toMatch(/precio/);
    expect(templateError("unica", { price: 5000, quantity: 0 })).toMatch(/cuántas/);
    expect(templateError("gratis", { price: 0, quantity: 50 })).toBeNull();
    expect(templateError("tandas", { price: 5000, quantity: 4 })).toMatch(/al menos 6/);
    expect(templateError("tandas", { price: 5000, quantity: 100 })).toBeNull();
  });
});
