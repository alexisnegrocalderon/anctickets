import { afterEach, describe, expect, it, vi } from "vitest";
import { decideAdminAccess, isWeakAdminSession } from "@/lib/admin-core";

afterEach(() => vi.unstubAllEnvs());

describe("ingreso único (pase)", () => {
  it("decideAdminAccess: el pase abre solo a un admin", () => {
    vi.stubEnv("ADMIN_EMAILS", "a@x.cl");
    expect(decideAdminAccess({ isAdmin: true, amrMethods: ["password"], aal: "aal1", ingresoUnico: true })).toBe("allow");
    expect(decideAdminAccess({ isAdmin: false, amrMethods: ["password"], aal: "aal1", ingresoUnico: true })).toBe("deny");
    expect(decideAdminAccess({ isAdmin: true, amrMethods: ["password"], aal: "aal1" })).toBe("deny");
  });
  it("isWeakAdminSession: con paso vigente no es débil; sin él, sí", () => {
    vi.stubEnv("ADMIN_EMAILS", "a@x.cl");
    expect(isWeakAdminSession({ email: "a@x.cl", amrMethods: ["webauthn"], aal: "aal1", pasoIngresoUnico: true })).toBe(false);
    expect(isWeakAdminSession({ email: "a@x.cl", amrMethods: ["webauthn"], aal: "aal1" })).toBe(true);
  });
});
