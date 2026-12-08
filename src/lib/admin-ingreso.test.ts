import { describe, expect, it } from "vitest";
import { OK_TTL_MS, PW_TTL_MS, passkeyUsedRecently, passwordProblem, signPass, verifyPass } from "./admin-ingreso";

const SECRET = "service-role-secreto";
const NOW = 1_800_000_000_000;

describe("pases firmados del ingreso único", () => {
  it("acepta un pase vigente del tipo y usuario correctos", async () => {
    const t = await signPass(SECRET, "ok", "u1", OK_TTL_MS, NOW);
    expect(await verifyPass(SECRET, t, "ok", "u1", NOW + 1000)).toBe(true);
  });
  it("rechaza otro usuario, otro tipo o vencido", async () => {
    const t = await signPass(SECRET, "pw", "u1", PW_TTL_MS, NOW);
    expect(await verifyPass(SECRET, t, "pw", "u2", NOW)).toBe(false);
    expect(await verifyPass(SECRET, t, "ok", "u1", NOW)).toBe(false);
    expect(await verifyPass(SECRET, t, "pw", "u1", NOW + PW_TTL_MS + 1)).toBe(false);
  });
  it("rechaza firma alterada, llave distinta, vacío y basura", async () => {
    const t = await signPass(SECRET, "ok", "u1", OK_TTL_MS, NOW);
    expect(await verifyPass(SECRET, t.slice(0, -2) + "xx", "ok", "u1", NOW)).toBe(false);
    expect(await verifyPass("otra-llave", t, "ok", "u1", NOW)).toBe(false);
    const forged = t.replace(`.${NOW + OK_TTL_MS}.`, `.${NOW + OK_TTL_MS * 100}.`);
    expect(await verifyPass(SECRET, forged, "ok", "u1", NOW)).toBe(false);
    for (const bad of [undefined, null, "", "a.b.c", "ok.u1.99999999999999.", "....."]) {
      expect(await verifyPass(SECRET, bad as string, "ok", "u1", NOW)).toBe(false);
    }
    expect(await verifyPass(undefined, t, "ok", "u1", NOW)).toBe(false);
    expect(await verifyPass(SECRET, t, "ok", undefined, NOW)).toBe(false);
  });
});

describe("passkeyUsedRecently", () => {
  const iso = (ms: number) => new Date(ms).toISOString();
  it("acepta uso de hace menos de 2 min", () => {
    expect(passkeyUsedRecently([{ last_used_at: iso(NOW - 30_000) }], NOW)).toBe(true);
  });
  it("rechaza uso viejo, sin fecha, futuro lejano o lista vacía", () => {
    expect(passkeyUsedRecently([{ last_used_at: iso(NOW - 10 * 60_000) }], NOW)).toBe(false);
    expect(passkeyUsedRecently([{}, { last_used_at: null }], NOW)).toBe(false);
    expect(passkeyUsedRecently([{ last_used_at: iso(NOW + 10 * 60_000) }], NOW)).toBe(false);
    expect(passkeyUsedRecently([], NOW)).toBe(false);
    expect(passkeyUsedRecently(null, NOW)).toBe(false);
    expect(passkeyUsedRecently([{ last_used_at: "basura" }], NOW)).toBe(false);
  });
});

describe("passwordProblem", () => {
  it("exige largo y que no contenga el correo", () => {
    expect(passwordProblem("corta", "alex@x.cl")).toMatch(/12/);
    expect(passwordProblem("alexito-1234-largo", "alexito@x.cl")).toMatch(/correo/);
    expect(passwordProblem("una clave larga y distinta", "alex@x.cl")).toBeNull();
    expect(passwordProblem("x".repeat(80), "a@x.cl")).toMatch(/72/);
  });
});
