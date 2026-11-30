import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const ORDER = "33333333-3333-4333-8333-333333333333";
const TYPE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TYPE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const QR1 = "5ee93e06-cf55-4f1b-9b8d-1b7a0b1c9a11";
const QR2 = "6ff93e06-cf55-4f1b-9b8d-1b7a0b1c9a22";
const QR3 = "7aa93e06-cf55-4f1b-9b8d-1b7a0b1c9a33";

const st = { allowed: true, attendeesError: false, attendeesCalls: 0 };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } }),
}));

const tickets = [
  { qr_code: QR1, status: "valid", order_id: ORDER, ticket_type_id: TYPE_A, seq: 1, holder_name: "Comprador", used_at: null, ticket_types: { name: "General" } },
  { qr_code: QR2, status: "valid", order_id: ORDER, ticket_type_id: TYPE_A, seq: 2, holder_name: "Comprador", used_at: null, ticket_types: { name: "General" } },
  { qr_code: QR3, status: "used", order_id: ORDER, ticket_type_id: TYPE_B, seq: 1, holder_name: "Comprador", used_at: "2026-12-05T01:00:00Z", ticket_types: { name: "VIP" } },
];
const attendees = [
  { order_id: ORDER, ticket_type_id: TYPE_A, seq: 1, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5" },
  { order_id: ORDER, ticket_type_id: TYPE_B, seq: 1, first_name: "Eva", last_name: "Mora", document_type: "passport", document: "AB123456" },
  // la entrada 2 del tipo A (QR2) NO tiene documento registrado
];

function page(rows: unknown[]) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order"]) c[m] = () => c;
  c.range = (from: number) => {
    const r = Promise.resolve({ data: from === 0 ? rows : [], error: null });
    return Object.assign(r, { returns: () => r });
  };
  return c;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async () => ({ data: st.allowed, error: null }),
    from: (table: string) => {
      if (table === "tickets") return page(tickets);
      if (table === "order_attendees") {
        st.attendeesCalls++;
        if (st.attendeesError) {
          const c: Record<string, unknown> = {};
          for (const m of ["select", "eq", "order"]) c[m] = () => c;
          c.range = () => {
            const r = Promise.resolve({ data: null, error: { message: "no existe la tabla" } });
            return Object.assign(r, { returns: () => r });
          };
          return c;
        }
        return page(attendees);
      }
      return page([]);
    },
  }),
}));

async function get() {
  const { GET } = await import("./route");
  const res = await GET(new Request("http://x"), { params: Promise.resolve({ eventId: EVENT_ID }) });
  return { status: res.status, json: (await res.json()) as { entries: Record<string, unknown>[] } };
}

const sha = (qr: string) => createHash("sha256").update(qr).digest("hex");

beforeEach(() => {
  Object.assign(st, { allowed: true, attendeesError: false, attendeesCalls: 0 });
});

describe("lista para escanear sin internet", () => {
  it("cada entrada trae el nombre y el documento de quien la usa, unidos por (orden, tipo, número)", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    const byHash = new Map(r.json.entries.map((e) => [e.h as string, e]));
    expect(byHash.get(sha(QR1))).toMatchObject({ n: "Ana Pérez", d: "RUT 12.345.678-5", t: "General", s: "valid" });
    // el número 1 del tipo B es otra persona que el número 1 del tipo A
    expect(byHash.get(sha(QR3))).toMatchObject({ n: "Eva Mora", d: "Pasaporte AB123456", t: "VIP", s: "used" });
  });

  it("una entrada sin documento registrado lo dice explícitamente (d = null) y conserva el nombre de la compra", async () => {
    const r = await get();
    const e = r.json.entries.find((x) => x.h === sha(QR2))!;
    expect(e.d).toBeNull();
    expect(e.n).toBe("Comprador");
  });

  it("nunca incluye el QR sin protección ni el correo: solo su hash", async () => {
    const r = await get();
    const text = JSON.stringify(r.json);
    expect(text).not.toContain(QR1);
    expect(text).not.toContain("@");
  });

  it("si no se puede leer la identidad, la lista SALE IGUAL (sin la clave d) para no dejar la puerta sin lista", async () => {
    st.attendeesError = true;
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.json.entries).toHaveLength(3);
    for (const e of r.json.entries) expect("d" in e).toBe(false);
    expect(r.json.entries.find((e) => e.h === sha(QR1))!.n).toBe("Comprador");
  });

  it("sin acceso al evento: 403 y no se leen documentos", async () => {
    st.allowed = false;
    const r = await get();
    expect(r.status).toBe(403);
    expect(st.attendeesCalls).toBe(0);
  });
});
