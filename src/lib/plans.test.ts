import { describe, expect, it } from "vitest";
import { EVENTS_FOR_MONTHLY, PRO_EVENT_PRICE, PRO_MONTH_PRICE, ticketsToPayPro } from "./plans";

describe("planes", () => {
  it("dice cuántas entradas pagan Pro", () => {
    expect(ticketsToPayPro(10_000)).toBe(2);
    expect(ticketsToPayPro(PRO_EVENT_PRICE)).toBe(1);
  });
  it("la mensualidad conviene justo desde los eventos que se anuncian", () => {
    expect(EVENTS_FOR_MONTHLY * PRO_EVENT_PRICE).toBeGreaterThan(PRO_MONTH_PRICE);
    expect((EVENTS_FOR_MONTHLY - 1) * PRO_EVENT_PRICE).toBeLessThanOrEqual(PRO_MONTH_PRICE);
  });
});
