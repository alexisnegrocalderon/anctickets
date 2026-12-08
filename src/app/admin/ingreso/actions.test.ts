import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "service-role-test";
const UID = "11111111-1111-4111-8111-111111111111";

const cookieJar = new Map<string, string>();
const signInWithPassword = vi.fn();
const signOut = vi.fn(async () => ({}));
const listPasskeys = vi.fn();
const getVerifiedUser = vi.fn();
const getSupabase = vi.fn(async () => ({ auth: { signOut } }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (cookieJar.has(n) ? { value: cookieJar.get(n) } : undefined),
    set: (n: string, v: string) => void cookieJar.set(n, v),
    delete: (n: string) => void cookieJar.delete(n),
  }),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { signInWithPassword, signOut } }) }));
vi.mock("@/lib/auth", () => ({ getVerifiedUser: () => getVerifiedUser(), getSupabase: () => getSupabase() }));
vi.mock("@/lib/supabase/admin", () => ({ createPasskeyAdminClient: () => ({ auth: { admin: { passkey: { listPasskeys } } } }) }));

import { OK_COOKIE, PW_COOKIE, signPass, PW_TTL_MS } from "@/lib/admin-ingreso";
import { completarIngreso, verificarClave } from "./actions";

const form = (email: string, password: string) => {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  return f;
};
const adminUser = { id: UID, email: "admin@test.cl", email_confirmed_at: "2026-01-01", app_metadata: {}, identities: [] };

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", SECRET);
  vi.stubEnv("ADMIN_EMAILS", "admin@test.cl");
  cookieJar.clear();
  signInWithPassword.mockReset();
  signOut.mockClear();
  listPasskeys.mockReset();
  getVerifiedUser.mockReset();
});

describe("verificarClave (paso 1)", () => {
  it("correo que no es admin: error genérico y no llega a Supabase", async () => {
    const r = await verificarClave(null, form("otro@test.cl", "una-clave-larga-123"));
    expect(r).toEqual({ ok: false, error: "Correo o clave incorrectos." });
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(cookieJar.size).toBe(0);
  });
  it("clave incorrecta: mismo error genérico y sin pase", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login" } });
    const r = await verificarClave(null, form("admin@test.cl", "mala"));
    expect(r.ok).toBe(false);
    expect(cookieJar.has(PW_COOKIE)).toBe(false);
  });
  it("clave correcta: deja el pase pw (no el ok), cierra la sesión sin cookies", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: adminUser }, error: null });
    const r = await verificarClave(null, form("ADMIN@test.cl ", "la-clave-correcta-123"));
    expect(r).toEqual({ ok: true });
    expect(cookieJar.has(PW_COOKIE)).toBe(true);
    expect(cookieJar.has(OK_COOKIE)).toBe(false);
    expect(signOut).toHaveBeenCalled();
  });
});

describe("completarIngreso (paso 2)", () => {
  it("sin pase de clave: falla y cierra la sesión", async () => {
    getVerifiedUser.mockResolvedValue(adminUser);
    const r = await completarIngreso();
    expect(r.ok).toBe(false);
    expect(cookieJar.has(OK_COOKIE)).toBe(false);
    expect(signOut).toHaveBeenCalled();
  });
  it("pase de clave de otro usuario: falla", async () => {
    getVerifiedUser.mockResolvedValue(adminUser);
    cookieJar.set(PW_COOKIE, await signPass(SECRET, "pw", "22222222-2222-4222-8222-222222222222", PW_TTL_MS));
    expect((await completarIngreso()).ok).toBe(false);
    expect(cookieJar.has(OK_COOKIE)).toBe(false);
  });
  it("passkey no usada hace poco: falla (no basta una passkey vieja)", async () => {
    getVerifiedUser.mockResolvedValue(adminUser);
    cookieJar.set(PW_COOKIE, await signPass(SECRET, "pw", UID, PW_TTL_MS));
    listPasskeys.mockResolvedValue({ data: [{ id: "p", created_at: "2026-01-01", last_used_at: "2026-01-02T00:00:00Z" }], error: null });
    expect((await completarIngreso()).ok).toBe(false);
    expect(cookieJar.has(OK_COOKIE)).toBe(false);
  });
  it("error al leer passkeys: falla cerrado", async () => {
    getVerifiedUser.mockResolvedValue(adminUser);
    cookieJar.set(PW_COOKIE, await signPass(SECRET, "pw", UID, PW_TTL_MS));
    listPasskeys.mockResolvedValue({ data: null, error: { message: "x" } });
    expect((await completarIngreso()).ok).toBe(false);
  });
  it("usuario que no es admin: falla aunque tenga pase", async () => {
    getVerifiedUser.mockResolvedValue({ ...adminUser, email: "otro@test.cl" });
    cookieJar.set(PW_COOKIE, await signPass(SECRET, "pw", UID, PW_TTL_MS));
    expect((await completarIngreso()).ok).toBe(false);
  });
  it("todo correcto: entrega el pase ok y borra el pase de clave", async () => {
    getVerifiedUser.mockResolvedValue(adminUser);
    cookieJar.set(PW_COOKIE, await signPass(SECRET, "pw", UID, PW_TTL_MS));
    listPasskeys.mockResolvedValue({ data: [{ id: "p", created_at: "2026-01-01", last_used_at: new Date().toISOString() }], error: null });
    expect(await completarIngreso()).toEqual({ ok: true });
    expect(cookieJar.has(OK_COOKIE)).toBe(true);
    expect(cookieJar.has(PW_COOKIE)).toBe(false);
  });
});
