import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const ORDER = "33333333-3333-4333-8333-333333333333";
const TYPE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const QR = "5ee93e06-cf55-4f1b-9b8d-1b7a0b1c9a11";

const st = {
  allowed: true,
  attendeesBroken: false,
  orArgs: [] as string[],
  byBuyer: [] as Record<string, unknown>[],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } }),
}));

const ticket = { qr_code: QR, status: "valid", used_at: null, holder_name: "Comprador", holder_email: "c@x.cl", order_id: ORDER, ticket_type_id: TYPE, seq: 1, ticket_types: { name: "General" } };
const attendeeRow = { order_id: ORDER, ticket_type_id: TYPE, seq: 1, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5" };

function chain(result: () => unknown, onOr?: (a: string) => void) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in", "returns"]) c[m] = () => c;
  c.or = (a: string) => {
    onOr?.(a);
    return c;
  };
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(res(result()));
  return c;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async () => ({ data: st.allowed, error: null }),
    from: (table: string) => {
      if (table === "tickets") {
        // 1ª consulta (por correo/nombre del comprador): lo que haya; 2ª (por orden): el ticket de Ana.
        let isFirst = true;
        return chain(() => {
          const out = { data: isFirst && st.orArgs.length === 0 ? st.byBuyer : [ticket], error: null };
          isFirst = false;
          return out;
        }, (a) => st.orArgs.push(a));
      }
      if (table === "order_attendees") {
        return chain(
          () => (st.attendeesBroken ? { data: null, error: { message: "no existe" } } : { data: [attendeeRow], error: null }),
          (a) => st.orArgs.push(a)
        );
      }
      return chain(() => ({ data: [], error: null }));
    },
  }),
}));

async function search(q: string) {
  const { GET } = await import("./route");
  const res = await GET(new Request(`http://x/api/tickets/search?eventId=${EVENT_ID}&q=${encodeURIComponent(q)}`));
  return { status: res.status, json: (await res.json()) as { results: Record<string, unknown>[] } };
}

beforeEach(() => {
  st.allowed = true;
  st.attendeesBroken = false;
  st.orArgs = [];
  st.byBuyer = [];
});

describe("búsqueda manual en la puerta", () => {
  it("encuentra por RUT aunque se escriba sin puntos ni guion, y muestra nombre y documento de quien usa la entrada", async () => {
    const r = await search("123456785");
    expect(r.status).toBe(200);
    expect(st.orArgs.some((a) => a.includes("document_key.ilike.%123456785%"))).toBe(true);
    expect(r.json.results).toEqual([
      {
        qrCode: QR,
        status: "valid",
        usedAt: null,
        holderName: "Ana Pérez",
        holderEmail: "c@x.cl",
        holderDocument: "RUT 12.345.678-5",
        ticketType: "General",
      },
    ]);
  });

  it("también busca por nombre y apellido de quien usa la entrada (palabra por palabra)", async () => {
    await search("Ana Pérez");
    const att = st.orArgs.find((a) => a.includes("first_name.ilike"))!;
    expect(att).toContain("first_name.ilike.%Ana%");
    expect(att).toContain("last_name.ilike.%Pérez%");
  });

  it("no deja pasar caracteres con significado en los filtros", async () => {
    await search("a%,b(c)*d");
    for (const a of st.orArgs) expect(a).not.toMatch(/[(),*]\w*[(),*]/); // sin comas/paréntesis/asterisco de usuario dentro de un valor
  });

  it("si la tabla de identidades no está disponible, la búsqueda sigue funcionando como antes", async () => {
    st.attendeesBroken = true;
    st.byBuyer = [ticket];
    const r = await search("Comprador");
    expect(r.status).toBe(200);
    expect(r.json.results).toHaveLength(1);
    expect(r.json.results[0]).toMatchObject({ qrCode: QR, holderName: "Comprador", holderDocument: null });
  });

  it("sin acceso al evento: 403", async () => {
    st.allowed = false;
    expect((await search("ana")).status).toBe(403);
  });
});
