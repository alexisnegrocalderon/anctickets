import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminUser } from "./admin-core";
import { hasPaidPlan } from "./plan-access";

const account = (app_metadata: Record<string, unknown> = {}, extra = {}) => ({ email: "productora@ejemplo.cl", email_confirmed_at: "2026-01-01", app_metadata, ...extra });

describe("quién usa lo de los planes pagados", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("una cuenta con plan asignado, sin ser administradora", () => {
    vi.stubEnv("ADMIN_EMAILS", "equipo@ejemplo.cl");
    for (const plan of ["caja", "full"]) {
      expect(hasPaidPlan(account({ plan }))).toBe(true);
      expect(isAdminUser(account({ plan }))).toBe(false);
    }
    expect(hasPaidPlan(account({}, { email: "equipo@ejemplo.cl" }))).toBe(true);
  });

  it("nadie más", () => {
    vi.stubEnv("ADMIN_EMAILS", "equipo@ejemplo.cl");
    for (const user of [null, account(), account({ plan: "gratis" }), account({ plan: true }), account({}, { user_metadata: { plan: "full" } }), account({ plan: "full" }, { email_confirmed_at: null })])
      expect(hasPaidPlan(user)).toBe(false);
  });
});
