import { describe, expect, it } from "vitest";
import { accountLink, ambassadorEntry } from "./entry-routing";
import { isReservedSlug } from "./reserved-slugs";

describe("ambassadorEntry (lo único que saca de la portada)", () => {
  it("sin código, la raíz es la portada", () => {
    expect(ambassadorEntry(null)).toBeNull();
    expect(ambassadorEntry(undefined)).toBeNull();
    expect(ambassadorEntry("")).toBeNull();
  });

  it("enlace con código de embajador va a la cartelera y conserva el código", () => {
    expect(ambassadorEntry("ABC123")).toBe("/eventos?ref=ABC123");
  });

  it("un código con formato inválido se ignora", () => {
    expect(ambassadorEntry("<script>")).toBeNull();
    expect(ambassadorEntry("ab")).toBeNull();
  });
});

describe("accountLink (el botón de cuenta de la portada)", () => {
  const anon = { loggedIn: false, isProducer: false, hasCaja: false };

  it("sin sesión ofrece entrar", () => {
    expect(accountLink(anon)).toEqual({ href: "/login", label: "Ya tengo cuenta" });
  });

  it("productora y persona de caja van al panel", () => {
    expect(accountLink({ ...anon, loggedIn: true, isProducer: true }).href).toBe("/dashboard");
    expect(accountLink({ ...anon, loggedIn: true, hasCaja: true }).href).toBe("/dashboard");
  });

  it("quien solo compra va a sus entradas, no al alta de productora", () => {
    expect(accountLink({ ...anon, loggedIn: true })).toEqual({ href: "/mis-entradas", label: "Mis entradas" });
  });
});

describe("rutas nuevas", () => {
  it("productores, cartelera y acceso-equipo quedan reservadas como slug de evento", () => {
    for (const s of ["productores", "cartelera", "acceso-equipo", "eventos"]) {
      expect(isReservedSlug(s)).toBe(true);
    }
  });
});

describe("onboardingNext", () => {
  it("acepta rutas del panel y rechaza el resto", async () => {
    const { onboardingNext } = await import("./safe-redirect");
    expect(onboardingNext("/dashboard/events/new")).toBe("/dashboard/events/new");
    expect(onboardingNext(undefined)).toBe("/dashboard");
    expect(onboardingNext("/admin")).toBe("/dashboard");
    expect(onboardingNext("//malo.com/dashboard")).toBe("/dashboard");
    expect(onboardingNext("/dashboardx")).toBe("/dashboard");
  });
});

describe("contadores de las puertas", () => {
  it("el navegador solo puede sumar claves conocidas, y no el alta", async () => {
    const { isClientMetric } = await import("./entry-metrics");
    expect(isClientMetric("puerta_eventos")).toBe(true);
    expect(isClientMetric("alta_productora")).toBe(false);
    expect(isClientMetric("drop table")).toBe(false);
    expect(isClientMetric(42)).toBe(false);
  });
});
