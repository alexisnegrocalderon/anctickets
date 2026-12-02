import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdmin = vi.fn();
const deliver = vi.fn();
let order: unknown = null;
vi.mock("@/lib/admin", () => ({ requireAdmin: () => requireAdmin(), getAdminEmails: () => [] }));
vi.mock("@/lib/orders", () => ({ deliverOrderEmail: (...a: unknown[]) => deliver(...a) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: order }) }) }) }) }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { resendOrderEmailAsAdmin } from "./actions";

const ORDER = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  requireAdmin.mockReset().mockResolvedValue({ id: "a", email: "admin@test.cl" });
  deliver.mockReset().mockResolvedValue(true);
  order = { status: "approved", email_sent_at: null, buyer_email: "ana@test.cl" };
});

describe("resendOrderEmailAsAdmin", () => {
  it("sin admin: lanza (404) y no envía nada", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));
    await expect(resendOrderEmailAsAdmin(ORDER)).rejects.toThrow("404");
    expect(deliver).not.toHaveBeenCalled();
  });
  it("id inválido: no envía", async () => {
    expect((await resendOrderEmailAsAdmin("no-es-uuid")).ok).toBe(false);
    expect(deliver).not.toHaveBeenCalled();
  });
  it("orden no aprobada: no envía", async () => {
    order = { status: "pending", email_sent_at: null, buyer_email: "ana@test.cl" };
    expect((await resendOrderEmailAsAdmin(ORDER)).ok).toBe(false);
    expect(deliver).not.toHaveBeenCalled();
  });
  it("orden inexistente: no envía", async () => {
    order = null;
    expect((await resendOrderEmailAsAdmin(ORDER)).ok).toBe(false);
    expect(deliver).not.toHaveBeenCalled();
  });
  it("enviado hace segundos: freno de un minuto", async () => {
    order = { status: "approved", email_sent_at: new Date().toISOString(), buyer_email: "ana@test.cl" };
    expect((await resendOrderEmailAsAdmin(ORDER)).ok).toBe(false);
    expect(deliver).not.toHaveBeenCalled();
  });
  it("éxito: reenvía con force y avisa a quién", async () => {
    const r = await resendOrderEmailAsAdmin(ORDER);
    expect(r).toEqual({ ok: true, message: "Enviado a ana@test.cl" });
    expect(deliver).toHaveBeenCalledWith(expect.anything(), ORDER, { force: true });
  });
  it("si el envío falla, lo dice", async () => {
    deliver.mockResolvedValue(false);
    expect((await resendOrderEmailAsAdmin(ORDER)).ok).toBe(false);
  });
});
