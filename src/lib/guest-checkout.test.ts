import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PENDING_PER_EMAIL, decideBuyerAccess, parseCheckoutMode } from "./guest-checkout";

vi.mock("server-only", () => ({}));

const base = { loggedIn: false, hasGuestPayload: true, mode: "guest" as const, isFree: false, pendingForEmail: 0 };

describe("decideBuyerAccess", () => {
  it("con sesión siempre puede, sin importar la opción de la productora", () => {
    expect(decideBuyerAccess({ ...base, loggedIn: true, mode: "login" })).toEqual({ ok: true, as: "user" });
    expect(decideBuyerAccess({ ...base, loggedIn: true, hasGuestPayload: false, isFree: true })).toEqual({ ok: true, as: "user" });
  });

  it("sin sesión y productora en modo directo: compra como invitado", () => {
    expect(decideBuyerAccess(base)).toEqual({ ok: true, as: "guest" });
  });

  it("sin sesión y productora 'con cuenta de Google': se pide iniciar sesión (como hoy)", () => {
    expect(decideBuyerAccess({ ...base, mode: "login" })).toEqual({ ok: false, status: 401, error: "Debes iniciar sesión" });
  });

  it("sin sesión y sin datos de invitado: se pide iniciar sesión", () => {
    expect(decideBuyerAccess({ ...base, hasGuestPayload: false })).toMatchObject({ ok: false, status: 401 });
  });

  it("las entradas gratis piden Google aunque la productora permita compra directa", () => {
    const r = decideBuyerAccess({ ...base, isFree: true });
    expect(r).toMatchObject({ ok: false, status: 401 });
    expect(r.ok === false && r.error).toMatch(/gratis/i);
  });

  it("frena a quien acumula compras pendientes con el mismo correo", () => {
    expect(decideBuyerAccess({ ...base, pendingForEmail: MAX_PENDING_PER_EMAIL - 1 })).toMatchObject({ ok: true });
    expect(decideBuyerAccess({ ...base, pendingForEmail: MAX_PENDING_PER_EMAIL })).toMatchObject({ ok: false, status: 429 });
  });
});

describe("parseCheckoutMode", () => {
  it("solo 'guest' activa la compra directa; todo lo demás es con cuenta", () => {
    expect(parseCheckoutMode("guest")).toBe("guest");
    expect(parseCheckoutMode("login")).toBe("login");
    expect(parseCheckoutMode(undefined)).toBe("login");
    expect(parseCheckoutMode(null)).toBe("login");
    expect(parseCheckoutMode("GUEST")).toBe("login");
    expect(parseCheckoutMode({})).toBe("login");
  });
});

describe("enlace seguro de la compra", () => {
  beforeEach(() => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "secreto-de-prueba");
  });
  const ID = "11111111-1111-4111-8111-111111111111";
  const OTHER = "22222222-2222-4222-8222-222222222222";

  it("firma y verifica; la firma de una orden no sirve para otra", async () => {
    const { signOrderLink, verifyOrderLink, orderLinkPath } = await import("./order-link");
    const t = signOrderLink(ID);
    expect(t).toHaveLength(32);
    expect(verifyOrderLink(ID, t)).toBe(true);
    expect(verifyOrderLink(OTHER, t)).toBe(false);
    expect(orderLinkPath(ID)).toBe(`/compra/${ID}?t=${t}`);
  });

  it("rechaza firmas vacías, cortas, alteradas o de otro tipo", async () => {
    const { signOrderLink, verifyOrderLink } = await import("./order-link");
    const t = signOrderLink(ID);
    expect(verifyOrderLink(ID, null)).toBe(false);
    expect(verifyOrderLink(ID, "")).toBe(false);
    expect(verifyOrderLink(ID, t.slice(0, 31))).toBe(false);
    expect(verifyOrderLink(ID, t.slice(0, 31) + (t.endsWith("a") ? "b" : "a"))).toBe(false);
    expect(verifyOrderLink(ID, 123 as unknown as string)).toBe(false);
  });

  it("sin el secreto del servidor no firma ni verifica (falla cerrado)", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "");
    const { signOrderLink, verifyOrderLink } = await import("./order-link");
    expect(() => signOrderLink(ID)).toThrow();
    expect(verifyOrderLink(ID, "a".repeat(32))).toBe(false);
  });

  it("otro secreto produce otra firma", async () => {
    const { signOrderLink } = await import("./order-link");
    const a = signOrderLink(ID);
    vi.stubEnv("MP_WEBHOOK_SECRET", "otro-secreto");
    expect(signOrderLink(ID)).not.toBe(a);
  });
});
