/**
 * La puerta: el ingreso lo registra check_in_ticket (no cambia). Estas pruebas
 * comprueban que, ADEMÁS, se muestra a quien usa la entrada (nombre y documento)
 * sin poder romper nunca el ingreso.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const TICKET_ID = "22222222-2222-4222-8222-222222222222";
const ORDER_ID = "33333333-3333-4333-8333-333333333333";
const TYPE_ID = "44444444-4444-4444-8444-444444444444";

const st = {
  user: { id: "u1" } as { id: string } | null,
  rpcData: null as Record<string, unknown> | null,
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
  ticketRow: { order_id: ORDER_ID, ticket_type_id: TYPE_ID, seq: 1 } as Record<string, unknown> | null,
  attendeeRow: null as Record<string, unknown> | null,
  attendeeThrows: false,
  attendeeLookups: 0,
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: st.user } }) } }),
}));

function chain(resolve: () => unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq"]) c[m] = () => c;
  c.maybeSingle = async () => resolve();
  return c;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: Record<string, unknown>) => {
      st.rpcCalls.push({ name, args });
      return { data: st.rpcData, error: null };
    },
    from: (table: string) => {
      if (table === "tickets") return chain(() => ({ data: st.ticketRow, error: null }));
      if (table === "order_attendees") {
        return chain(() => {
          st.attendeeLookups++;
          if (st.attendeeThrows) throw new Error("boom");
          return { data: st.attendeeRow, error: null };
        });
      }
      return chain(() => ({ data: null, error: null }));
    },
  }),
}));

async function post(body: unknown) {
  const { POST } = await import("./route");
  const res = await POST(new Request("http://x/api/tickets/validate", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

const ANA = { first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5", order_id: ORDER_ID, ticket_type_id: TYPE_ID, seq: 1 };

beforeEach(() => {
  Object.assign(st, {
    user: { id: "u1" },
    rpcData: { result: "ok", ticket_id: TICKET_ID, holder_name: "Comprador Original", holder_email: "c@x.cl", ticket_type: "General", used_at: null, counts: { checked_in: 1, total: 10 } },
    ticketRow: { order_id: ORDER_ID, ticket_type_id: TYPE_ID, seq: 1 },
    attendeeRow: null,
    attendeeThrows: false,
    attendeeLookups: 0,
  });
  st.rpcCalls = [];
});

const body = { qr: "5ee93e06-cf55-4f1b-9b8d-1b7a0b1c9a11", eventId: EVENT_ID };

describe("validar entrada: quién usa la entrada", () => {
  it("registra el ingreso igual que siempre (una sola llamada a check_in_ticket, mismos datos)", async () => {
    st.attendeeRow = ANA;
    await post(body);
    expect(st.rpcCalls).toEqual([{ name: "check_in_ticket", args: { p_qr: body.qr, p_event_id: EVENT_ID, p_user_id: "u1" } }]);
  });

  it("entrada válida con identidad: muestra el nombre de quien la usa y su documento", async () => {
    st.attendeeRow = ANA;
    const r = await post(body);
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({
      result: "ok",
      holder_name: "Ana Pérez",
      holder_document: "RUT 12.345.678-5",
      identity: "ok",
      ticket_type: "General",
      counts: { checked_in: 1, total: 10 },
    });
  });

  it("entrada sin documento registrado: avisa 'missing', conserva el nombre de la compra y el ingreso queda hecho", async () => {
    st.attendeeRow = null;
    const r = await post(body);
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ result: "ok", holder_name: "Comprador Original", holder_document: null, identity: "missing" });
  });

  it("si la consulta de la identidad falla, el ingreso NO se rompe: responde igual y avisa 'error'", async () => {
    st.attendeeThrows = true;
    const r = await post(body);
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ result: "ok", holder_name: "Comprador Original", identity: "error", counts: { checked_in: 1, total: 10 } });
  });

  it("entrada ya usada: también muestra a quien corresponde (para comparar con el carné)", async () => {
    st.rpcData = { result: "already_used", ticket_id: TICKET_ID, holder_name: "Comprador Original", ticket_type: "General", used_at: "2026-12-05T01:00:00Z" };
    st.attendeeRow = ANA;
    const r = await post(body);
    expect(r.json).toMatchObject({ result: "already_used", holder_name: "Ana Pérez", holder_document: "RUT 12.345.678-5", used_at: "2026-12-05T01:00:00Z" });
  });

  it("entrada de OTRO evento: no se entregan datos personales ni se consulta nada", async () => {
    st.rpcData = { result: "wrong_event", ticket_id: TICKET_ID, other_event_title: "Otro evento", holder_name: null };
    st.attendeeRow = ANA;
    const r = await post(body);
    expect(r.json).toEqual({ result: "wrong_event", ticket_id: TICKET_ID, other_event_title: "Otro evento", holder_name: null });
    expect(st.attendeeLookups).toBe(0);
  });

  it("entrada inexistente: sin identidad", async () => {
    st.rpcData = { result: "not_found", ticket_id: null };
    const r = await post(body);
    expect(r.json).toEqual({ result: "not_found", ticket_id: null });
    expect(st.attendeeLookups).toBe(0);
  });

  it("sin acceso al evento: 403 y no se leen datos", async () => {
    st.rpcData = { result: "forbidden", ticket_id: null };
    const r = await post(body);
    expect(r.status).toBe(403);
    expect(st.attendeeLookups).toBe(0);
  });

  it("sin sesión: 401 y no se llama a la base", async () => {
    st.user = null;
    const r = await post(body);
    expect(r.status).toBe(401);
    expect(st.rpcCalls).toHaveLength(0);
  });
});
