import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const OWNER = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const ORDER_GUEST = "33333333-3333-4333-8333-333333333333";
const ORDER_USER = "44444444-4444-4444-8444-444444444444";
const TYPE = "55555555-5555-4555-8555-555555555555";

const st = { user: { id: OWNER } as { id: string } | null, organizer: OWNER, detailsCalls: 0, detailsError: false, attendeeCalls: 0 };

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "range", "returns", "single"]) c[m] = () => c;
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(res(result));
  return c;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: st.user } }) },
    from: (table: string) => {
      if (table === "events") return chain({ data: { id: EVENT_ID, slug: "noche-neon", organizer_id: st.organizer }, error: null });
      return chain({
        data: [
          { ticket_type_id: TYPE, seq: 1, qr_code: "q1", status: "valid", used_at: null, holder_name: "Ana Pérez", holder_email: null, ticket_types: { name: "General" },
            orders: { id: ORDER_GUEST, status: "approved", kind: "sale", buyer_email: "ana@correo.cl", created_at: "2026-12-01T12:00:00Z", discount_codes: null, ambassadors: null } },
          { ticket_type_id: TYPE, seq: 1, qr_code: "q2", status: "valid", used_at: null, holder_name: null, holder_email: null, ticket_types: { name: "General" },
            orders: { id: ORDER_USER, status: "approved", kind: "sale", buyer_email: "yo@gmail.com", created_at: "2026-12-01T12:00:00Z", discount_codes: null, ambassadors: null } },
        ],
        error: null,
      });
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "order_attendees") {
        // identidad de cada entrada del evento (paginada)
        const c: Record<string, unknown> = {};
        for (const m of ["select", "eq", "order"]) c[m] = () => c;
        c.range = async (from: number) => {
          st.attendeeCalls++;
          if (st.detailsError) return { data: null, error: { message: "no existe" } };
          return {
            data: from === 0 ? [{ order_id: ORDER_GUEST, ticket_type_id: TYPE, seq: 1, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5" }] : [],
            error: null,
          };
        };
        return c;
      }
      return {
        select: () => ({
          in: async () => {
            st.detailsCalls++;
            if (st.detailsError) return { data: null, error: { message: "no existe" } };
            return { data: [{ order_id: ORDER_GUEST, document_type: "rut", document: "12.345.678-5", phone: "+56912345678" }], error: null };
          },
        }),
      };
    },
  }),
}));

async function get() {
  const { GET } = await import("./route");
  return GET(new Request("http://x"), { params: Promise.resolve({ id: EVENT_ID }) });
}

beforeEach(() => {
  Object.assign(st, { user: { id: OWNER }, organizer: OWNER, detailsCalls: 0, detailsError: false, attendeeCalls: 0 });
});

describe("CSV de asistentes: identidad de cada entrada y datos del comprador", () => {
  it("la productora dueña ve el documento de quien usa cada entrada y el RUT y WhatsApp de la compra directa", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const csv = await res.text();
    const [header, guest, user] = csv.replace(/^﻿/, "").split("\n");
    expect(header).toContain("Documento del titular");
    expect(header).toContain("Documento del comprador");
    expect(header).toContain("WhatsApp del comprador");
    expect(guest).toContain("Ana Pérez,RUT 12.345.678-5"); // titular y su documento
    expect(guest).toContain("'+56912345678"); // el apóstrofo evita que Excel lo trate como fórmula
    // una entrada sin identidad registrada sale como siempre, sin documento
    expect(user).not.toContain("RUT");
    expect(user).not.toContain("+569");
  });

  it("quien no es dueña del evento recibe 404 y NO se leen los datos personales", async () => {
    st.organizer = "99999999-9999-4999-8999-999999999999";
    const res = await get();
    expect(res.status).toBe(404);
    expect(st.detailsCalls).toBe(0);
    expect(st.attendeeCalls).toBe(0);
  });

  it("sin sesión: 401 y no se leen los datos personales", async () => {
    st.user = null;
    expect((await get()).status).toBe(401);
    expect(st.detailsCalls).toBe(0);
    expect(st.attendeeCalls).toBe(0);
  });

  it("si la tabla de datos no está disponible, el CSV igual sale (sin esas columnas llenas)", async () => {
    st.detailsError = true;
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain("12.345.678-5");
  });
});
