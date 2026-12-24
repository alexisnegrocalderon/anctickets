import { describe, expect, it } from "vitest";
import { PAID_PLANS } from "./plans";

describe("planes", () => {
  it("cada plan cuesta más que el anterior y admite más equipos", () => {
    for (let i = 1; i < PAID_PLANS.length; i++) {
      expect(PAID_PLANS[i].eventPrice).toBeGreaterThan(PAID_PLANS[i - 1].eventPrice);
      expect(PAID_PLANS[i].monthPrice).toBeGreaterThan(PAID_PLANS[i - 1].monthPrice);
      expect(PAID_PLANS[i].devices ?? Infinity).toBeGreaterThan(PAID_PLANS[i - 1].devices ?? Infinity);
    }
  });
  it("la mensualidad conviene desde dos eventos al mes, como dice la página", () => {
    for (const p of PAID_PLANS) {
      expect(p.monthPrice).toBeGreaterThan(p.eventPrice);
      expect(p.monthPrice).toBeLessThan(p.eventPrice * 2);
    }
  });
});
