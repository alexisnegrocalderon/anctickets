import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ABANDONED_RETENTION_DAYS, purgeAbandonedIdentity } from "./identity-purge";

function fakeAdmin(orders: { id: string }[], opts: { selectError?: boolean; deleteError?: boolean } = {}) {
  const log: { table: string; op: string; args?: unknown[] }[] = [];
  const admin = {
    from: (table: string) => {
      const c: Record<string, unknown> = {};
      c.select = () => {
        log.push({ table, op: "select" });
        return c;
      };
      c.in = (...args: unknown[]) => {
        log.push({ table, op: "in", args });
        return c;
      };
      c.lt = (...args: unknown[]) => {
        log.push({ table, op: "lt", args });
        return c;
      };
      c.limit = () => Promise.resolve({ data: opts.selectError ? null : orders, error: opts.selectError ? { message: "x" } : null });
      c.delete = () => {
        log.push({ table, op: "delete" });
        return { in: (...args: unknown[]) => { log.push({ table, op: "delete-in", args }); return Promise.resolve({ error: opts.deleteError ? { message: "x" } : null }); } };
      };
      return c;
    },
  };
  return { admin, log };
}

describe("limpieza de datos de compras que no se concretaron", () => {
  const now = new Date("2026-12-10T12:00:00Z");

  it("solo mira órdenes vencidas, canceladas o rechazadas con más de 7 días, y borra sus datos", async () => {
    const { admin, log } = fakeAdmin([{ id: "o1" }, { id: "o2" }]);
    const r = await purgeAbandonedIdentity(admin as never, now);
    expect(r).toEqual({ orders: 2 });
    expect(log.find((l) => l.op === "in" && l.table === "orders")!.args).toEqual(["status", ["expired", "cancelled", "rejected"]]);
    const cutoff = new Date(now.getTime() - ABANDONED_RETENTION_DAYS * 86400_000).toISOString();
    expect(log.find((l) => l.op === "lt")!.args).toEqual(["updated_at", cutoff]);
    expect(log.filter((l) => l.op === "delete-in").map((l) => l.table).sort()).toEqual(["order_attendees", "order_buyer_details"]);
  });

  it("nunca incluye compras aprobadas ni pendientes", async () => {
    const { admin, log } = fakeAdmin([{ id: "o1" }]);
    await purgeAbandonedIdentity(admin as never, now);
    const statuses = log.find((l) => l.op === "in" && l.table === "orders")!.args![1] as string[];
    expect(statuses).not.toContain("approved");
    expect(statuses).not.toContain("pending");
    expect(statuses).not.toContain("refunded");
  });

  it("sin órdenes que limpiar no borra nada", async () => {
    const { admin, log } = fakeAdmin([]);
    expect(await purgeAbandonedIdentity(admin as never, now)).toEqual({ orders: 0 });
    expect(log.some((l) => l.op === "delete-in")).toBe(false);
  });

  it("si falla, no lanza (el cron sigue)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await purgeAbandonedIdentity(fakeAdmin([{ id: "o1" }], { selectError: true }).admin as never, now)).toEqual({ orders: 0 });
    expect(await purgeAbandonedIdentity(fakeAdmin([{ id: "o1" }], { deleteError: true }).admin as never, now)).toEqual({ orders: 0 });
  });
});
