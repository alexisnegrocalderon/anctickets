/**
 * Pruebas del checkout con la base y Mercado Pago SIMULADOS. Lo importante:
 *  1) quien tiene sesión compra exactamente como antes;
 *  2) sin sesión solo se compra si la productora activó la compra directa;
 *  3) la compra directa guarda los datos, firma el enlace y respeta los frenos.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const ORDER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EVENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORGANIZER_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const USER_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

type State = {
  user: { id: string; email: string } | null;
  mode: "login" | "guest";
  pendingCount: number;
  isFree: boolean;
  detailsError: boolean;
  attendeesError: boolean;
  rpcCalls: { name: string; args: Record<string, unknown> }[];
  details: Record<string, unknown>[];
  attendees: Record<string, unknown>[];
  /** Orden en que ocurren las escrituras, para comprobar que los datos se guardan ANTES de aprobar. */
  steps: string[];
  preferences: Record<string, unknown>[];
};

const st: State = {
  user: null,
  mode: "login",
  pendingCount: 0,
  isFree: false,
  detailsError: false,
  attendeesError: false,
  rpcCalls: [],
  details: [],
  attendees: [],
  steps: [],
  preferences: [],
};

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: st.user } }) } }),
}));

/** Cadena que imita el cliente de Supabase: cada llamada devuelve la misma cadena y al esperarla entrega el resultado. */
function chain(result: unknown, record?: (m: string, a: unknown[]) => void) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gt", "update", "insert", "single", "maybeSingle"]) {
    c[m] = (...a: unknown[]) => {
      record?.(m, a);
      return c;
    };
  }
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(res(result));
  return c;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "profiles") return chain({ data: { checkout_mode: st.mode }, error: null });
      if (table === "order_buyer_details") {
        return {
          insert: async (row: Record<string, unknown>) => {
            st.steps.push("details");
            st.details.push(row);
            return { error: st.detailsError ? { message: "boom" } : null };
          },
          delete: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === "order_attendees") {
        return {
          insert: async (rows: Record<string, unknown>[]) => {
            st.steps.push("attendees");
            if (!st.attendeesError) st.attendees.push(...rows);
            return { error: st.attendeesError ? { message: "boom" } : null };
          },
          delete: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === "orders") {
        // count de pendientes (select con head), update de la preferencia, o lectura de reserved_until
        let isCount = false;
        const c = chain({ count: st.pendingCount, data: { reserved_until: new Date(Date.now() + 1_200_000).toISOString() }, error: null }, (m, a) => {
          if (m === "select" && (a[1] as { head?: boolean } | undefined)?.head) isCount = true;
        });
        void isCount;
        return c;
      }
      return chain({ data: null, error: null });
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      st.rpcCalls.push({ name, args });
      st.steps.push(name);
      if (name === "create_pending_order") return { data: ORDER_ID, error: null };
      return { data: null, error: null };
    },
  }),
}));

vi.mock("@/lib/checkout", async () => {
  const real = await vi.importActual<typeof import("@/lib/checkout")>("@/lib/checkout");
  return {
    ...real,
    buildQuote: async () => ({
      event: { id: EVENT_ID, organizer_id: ORGANIZER_ID, title: "Noche Neón", slug: "noche-neon" },
      priced: {
        isFree: st.isFree,
        lines: [{ ticketTypeId: "tt1", quantity: 2, unitFinalPrice: st.isFree ? 0 : 10000, unitDiscount: 0 }],
        totalAmount: st.isFree ? 0 : 22000,
        serviceFeeAmount: st.isFree ? 0 : 2000,
        mpFeeAmount: 0,
        ancFeeAmount: 500,
        discountTotal: 0,
      },
      discount: null,
      ambassadorId: null,
      ticketTypes: new Map([["tt1", { name: "General" }]]),
    }),
  };
});

vi.mock("@/lib/mp-accounts", () => ({
  getMpAccountByOrganizer: async () => ({ organizer_id: ORGANIZER_ID, access_token: "x" }),
  getFreshSellerToken: async () => "seller-token",
}));
vi.mock("@/lib/mercadopago", () => ({
  createMpPreference: async (p: Record<string, unknown>) => {
    st.preferences.push(p);
    return { id: "pref-1", init_point: "https://mp.test/pagar" };
  },
}));
vi.mock("@/lib/orders", () => ({ deliverOrderEmail: async () => true }));

const IDENT = { firstName: "Ana", lastName: "Pérez", documentType: "rut", document: "12.345.678-5" };
const BUYER_USER = { ...IDENT, phone: "" };
const BUYER_GUEST = { ...IDENT, email: "Ana@Correo.cl", phone: "", website: "" };
const ENTRY_1 = { ticketTypeId: "tt1", seq: 1, ...IDENT };
const ENTRY_2 = { ticketTypeId: "tt1", seq: 2, firstName: "Luis", lastName: "Soto", documentType: "rut", document: "11.111.111-1" };
const ATTENDEES = [ENTRY_1, ENTRY_2];

async function call(body: unknown) {
  const { POST } = await import("./route");
  const res = await POST(new Request("http://x/api/checkout", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  vi.stubEnv("MP_WEBHOOK_SECRET", "secreto-de-prueba");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tickets.test");
  Object.assign(st, { user: null, mode: "login", pendingCount: 0, isFree: false, detailsError: false, attendeesError: false });
  st.rpcCalls = [];
  st.details = [];
  st.attendees = [];
  st.steps = [];
  st.preferences = [];
});

const items = [{ ticketTypeId: "tt1", quantity: 2 }];
const asUser = { eventId: EVENT_ID, items, buyer: BUYER_USER, attendees: ATTENDEES };
const asGuest = { eventId: EVENT_ID, items, buyer: BUYER_GUEST, attendees: ATTENDEES };

describe("checkout: quien tiene sesión compra como siempre, pero con identidad por entrada", () => {
  beforeEach(() => {
    st.user = { id: USER_ID, email: "yo@correo.cl" };
  });

  it("usa su cuenta como comprador, guarda los datos de cada entrada y vuelve a Mis entradas", async () => {
    const r = await call(asUser);
    expect(r.status).toBe(200);
    expect(r.json.initPoint).toBe("https://mp.test/pagar");
    const create = st.rpcCalls.find((c) => c.name === "create_pending_order")!;
    expect(create.args.p_buyer_id).toBe(USER_ID);
    expect(create.args.p_buyer_email).toBe("yo@correo.cl");
    expect(create.args.p_holder_name).toBe("Ana Pérez");
    expect(st.preferences[0].successUrl).toBe(`https://tickets.test/mis-entradas?order=${ORDER_ID}`);
    expect(st.preferences[0].payerEmail).toBe("yo@correo.cl");

    expect(st.attendees).toEqual([
      { order_id: ORDER_ID, ticket_type_id: "tt1", seq: 1, event_id: EVENT_ID, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5" },
      { order_id: ORDER_ID, ticket_type_id: "tt1", seq: 2, event_id: EVENT_ID, first_name: "Luis", last_name: "Soto", document_type: "rut", document: "11.111.111-1" },
    ]);
    expect(st.details).toEqual([
      { order_id: ORDER_ID, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5", phone: null },
    ]);
  });

  it("sin datos del comprador: 400, sin reservar nada", async () => {
    const r = await call({ eventId: EVENT_ID, items, attendees: ATTENDEES });
    expect(r.status).toBe(400);
    expect(r.json.scope).toBe("buyer");
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("con RUT inválido del comprador: 400 con el campo", async () => {
    const r = await call({ ...asUser, buyer: { ...BUYER_USER, document: "12.345.678-9" } });
    expect(r.status).toBe(400);
    expect(r.json).toMatchObject({ scope: "buyer", field: "document" });
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("falta una entrada: 400 y no reserva nada", async () => {
    const r = await call({ ...asUser, attendees: [ENTRY_1] });
    expect(r.status).toBe(400);
    expect(r.json.scope).toBe("attendee");
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("el mismo documento en dos entradas: 400 diciendo cuál", async () => {
    const r = await call({ ...asUser, attendees: [ENTRY_1, { ...ENTRY_2, document: "12.345.678-5" }] });
    expect(r.status).toBe(400);
    expect(r.json).toMatchObject({ scope: "attendee", entry: "tt1:2", field: "document" });
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("un cliente viejo que no manda identidad no puede comprar", async () => {
    const r = await call({ eventId: EVENT_ID, items });
    expect(r.status).toBe(400);
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("con sesión ignora un correo distinto que mande el navegador", async () => {
    await call({ ...asUser, buyer: { ...BUYER_USER, email: "otro@correo.cl" } });
    expect(st.rpcCalls.find((c) => c.name === "create_pending_order")!.args.p_buyer_email).toBe("yo@correo.cl");
  });

  it("con sesión ignora la opción de compra directa de la productora", async () => {
    st.mode = "guest";
    await call(asUser);
    expect(st.rpcCalls.find((c) => c.name === "create_pending_order")!.args.p_buyer_id).toBe(USER_ID);
  });

  it("entrada GRATIS: también pide los datos y los guarda ANTES de aprobar la orden", async () => {
    st.isFree = true;
    const r = await call(asUser);
    expect(r.status).toBe(200);
    expect(r.json.redirectUrl).toBe(`https://tickets.test/mis-entradas?order=${ORDER_ID}`);
    const steps = st.steps.filter((x) => ["create_pending_order", "attendees", "details", "approve_order"].includes(x));
    expect(steps).toEqual(["create_pending_order", "attendees", "details", "approve_order"]);
    expect(st.attendees).toHaveLength(2);
  });

  it("gratis sin los datos de cada entrada: 400 y no se aprueba nada", async () => {
    st.isFree = true;
    const r = await call({ eventId: EVENT_ID, items, buyer: BUYER_USER });
    expect(r.status).toBe(400);
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("si no se pueden guardar los datos de las entradas: se cancela la orden y no se cobra", async () => {
    st.attendeesError = true;
    const r = await call(asUser);
    expect(r.status).toBe(500);
    expect(st.rpcCalls.map((c) => c.name)).toEqual(["create_pending_order", "fail_order"]);
    expect(st.preferences).toHaveLength(0);
  });
});

describe("checkout: sin sesión", () => {
  it("sin datos de comprador: 401 como hoy", async () => {
    const r = await call({ eventId: EVENT_ID, items });
    expect(r.status).toBe(401);
    expect(r.json.error).toBe("Debes iniciar sesión");
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("con cuerpo ilegible: 401 como hoy", async () => {
    const { POST } = await import("./route");
    const res = await POST(new Request("http://x/api/checkout", { method: "POST", body: "no-json" }));
    expect(res.status).toBe(401);
  });

  it("productora 'con cuenta de Google': 401 y no se reserva nada", async () => {
    st.mode = "login";
    const r = await call(asGuest);
    expect(r.status).toBe(401);
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("entradas gratis: piden Google aunque la productora permita compra directa", async () => {
    st.mode = "guest";
    st.isFree = true;
    const r = await call(asGuest);
    expect(r.status).toBe(401);
    expect(String(r.json.error)).toMatch(/gratis/i);
    expect(st.rpcCalls).toHaveLength(0);
  });
});

describe("checkout: compra directa", () => {
  beforeEach(() => {
    st.mode = "guest";
  });

  it("crea la orden sin comprador, guarda comprador y cada entrada, firma el enlace y cobra con el correo escrito", async () => {
    const r = await call(asGuest);
    expect(r.status).toBe(200);
    expect(r.json.initPoint).toBe("https://mp.test/pagar");

    const create = st.rpcCalls.find((c) => c.name === "create_pending_order")!;
    expect(create.args.p_buyer_id).toBeNull();
    expect(create.args.p_buyer_email).toBe("ana@correo.cl");
    expect(create.args.p_holder_name).toBe("Ana Pérez");
    expect(create.args.p_kind).toBe("sale");

    expect(st.details).toEqual([
      { order_id: ORDER_ID, first_name: "Ana", last_name: "Pérez", document_type: "rut", document: "12.345.678-5", phone: null },
    ]);
    expect(st.attendees).toHaveLength(2);

    const { signOrderLink } = await import("@/lib/order-link");
    const link = `https://tickets.test/compra/${ORDER_ID}?t=${signOrderLink(ORDER_ID)}`;
    expect(st.preferences[0].successUrl).toBe(link);
    expect(st.preferences[0].pendingUrl).toBe(link);
    expect(st.preferences[0].payerEmail).toBe("ana@correo.cl");
    expect(st.preferences[0].failureUrl).toBe("https://tickets.test/noche-neon?checkout=failed");
  });

  it("acepta pasaporte y WhatsApp opcional", async () => {
    const r = await call({ ...asGuest, buyer: { ...BUYER_GUEST, documentType: "passport", document: "ab 123456", phone: "+54 9 11 2345 6789" } });
    expect(r.status).toBe(200);
    expect(st.details[0]).toMatchObject({ document_type: "passport", document: "AB123456", phone: "+5491123456789" });
  });

  it("RUT inválido del comprador: 400 con el campo, sin reservar", async () => {
    const r = await call({ ...asGuest, buyer: { ...BUYER_GUEST, document: "12.345.678-9" } });
    expect(r.status).toBe(400);
    expect(r.json).toMatchObject({ scope: "buyer", field: "document" });
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("correo inválido: 400 con el campo", async () => {
    const r = await call({ ...asGuest, buyer: { ...BUYER_GUEST, email: "sin-arroba" } });
    expect(r.json).toMatchObject({ scope: "buyer", field: "email" });
  });

  it("faltan los datos de una entrada: 400", async () => {
    const r = await call({ ...asGuest, attendees: [ENTRY_1] });
    expect(r.status).toBe(400);
    expect(r.json.scope).toBe("attendee");
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("campo trampa lleno (bot): 400 y sin reservar", async () => {
    const r = await call({ ...asGuest, buyer: { ...BUYER_GUEST, website: "http://spam" } });
    expect(r.status).toBe(400);
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("demasiadas compras sin terminar con ese correo: 429", async () => {
    st.pendingCount = 3;
    const r = await call(asGuest);
    expect(r.status).toBe(429);
    expect(st.rpcCalls).toHaveLength(0);
  });

  it("si no se pueden guardar los datos del comprador, se cancela la orden (libera el cupo) y no se cobra", async () => {
    st.detailsError = true;
    const r = await call(asGuest);
    expect(r.status).toBe(500);
    expect(st.rpcCalls.map((c) => c.name)).toEqual(["create_pending_order", "fail_order"]);
    expect(st.rpcCalls[1].args).toEqual({ p_order_id: ORDER_ID, p_new_status: "cancelled" });
    expect(st.preferences).toHaveLength(0);
  });

  it("sin el secreto para firmar el enlace: 503 y NO reserva nada", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "");
    const r = await call(asGuest);
    expect(r.status).toBe(503);
    expect(st.rpcCalls).toHaveLength(0);
  });
});
