/**
 * Cortesías: una entrada por persona, con su identidad guardada ANTES de aprobar
 * (en la puerta el documento se compara con el carné).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const TYPE_ID = "22222222-2222-4222-8222-222222222222";
const ORDER_ID = "33333333-3333-4333-8333-333333333333";

const st = {
  steps: [] as string[],
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
  attendees: [] as Record<string, unknown>[],
  details: [] as Record<string, unknown>[],
  attendeeError: false,
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "prod-1" } } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { id: EVENT_ID } }) }) }) }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "profiles") return { select: () => ({ ilike: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
      if (table === "order_attendees") {
        return {
          insert: async (row: Record<string, unknown>) => {
            st.steps.push("attendees");
            if (!st.attendeeError) st.attendees.push(row);
            return { error: st.attendeeError ? { message: "boom" } : null };
          },
          delete: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === "order_buyer_details") {
        return {
          insert: async (row: Record<string, unknown>) => {
            st.steps.push("details");
            st.details.push(row);
            return { error: null };
          },
          delete: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      return {};
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      st.steps.push(name);
      st.rpcCalls.push({ name, args });
      return { data: name === "create_pending_order" ? ORDER_ID : null, error: null };
    },
  }),
}));

vi.mock("@/lib/checkout", async () => {
  const real = await vi.importActual<typeof import("@/lib/checkout")>("@/lib/checkout");
  return {
    ...real,
    buildQuote: async () => ({
      event: { id: EVENT_ID, organizer_id: "prod-1" },
      priced: { isFree: false, lines: [{ ticketTypeId: TYPE_ID, quantity: 1, unitFinalPrice: 5000, unitDiscount: 0 }], totalAmount: 5000, serviceFeeAmount: 0, mpFeeAmount: 0, ancFeeAmount: 0, discountTotal: 0 },
      discount: null,
      ambassadorId: null,
      ticketTypes: new Map(),
    }),
  };
});
vi.mock("@/lib/orders", () => ({ deliverOrderEmail: async () => true }));

import { issueCourtesy } from "./actions";

function form(over: Record<string, string> = {}) {
  const f = new FormData();
  const base: Record<string, string> = {
    ticket_type_id: TYPE_ID,
    first_name: "Eva",
    last_name: "Mora",
    document_type: "rut",
    document: "22222222-2",
    email: "Eva@Correo.cl",
    ...over,
  };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
}

beforeEach(() => {
  st.steps = [];
  st.rpcCalls = [];
  st.attendees = [];
  st.details = [];
  st.attendeeError = false;
});

describe("issueCourtesy", () => {
  it("emite UNA entrada con la identidad de la persona, guardada antes de aprobar", async () => {
    const r = await issueCourtesy(EVENT_ID, null, form());
    expect(r?.ok).toBe(true);
    const create = st.rpcCalls.find((c) => c.name === "create_pending_order")!;
    expect(create.args.p_buyer_email).toBe("eva@correo.cl");
    expect(create.args.p_holder_name).toBe("Eva Mora");
    expect(create.args.p_kind).toBe("courtesy");
    expect((create.args.p_items as { quantity: number }[])[0].quantity).toBe(1);
    expect(st.attendees).toEqual([
      { order_id: ORDER_ID, ticket_type_id: TYPE_ID, seq: 1, event_id: EVENT_ID, first_name: "Eva", last_name: "Mora", document_type: "rut", document: "22.222.222-2" },
    ]);
    expect(st.steps.filter((x) => ["create_pending_order", "attendees", "details", "approve_order"].includes(x))).toEqual([
      "create_pending_order",
      "attendees",
      "details",
      "approve_order",
    ]);
  });

  it("sin documento o con documento inválido: no emite nada", async () => {
    for (const over of [{ document: "" }, { document: "22.222.222-9" }, { first_name: "" }, { last_name: "1" }] as Record<string, string>[]) {
      st.steps = [];
      const r = await issueCourtesy(EVENT_ID, null, form(over));
      expect(r?.error).toBeTruthy();
      expect(st.steps).toHaveLength(0);
    }
  });

  it("acepta pasaporte", async () => {
    const r = await issueCourtesy(EVENT_ID, null, form({ document_type: "passport", document: "ab 123456" }));
    expect(r?.ok).toBe(true);
    expect(st.attendees[0]).toMatchObject({ document_type: "passport", document: "AB123456" });
  });

  it("correo inválido: no emite nada", async () => {
    const r = await issueCourtesy(EVENT_ID, null, form({ email: "sin-arroba" }));
    expect(r?.error).toBeTruthy();
    expect(st.steps).toHaveLength(0);
  });

  it("si no se puede guardar la identidad: cancela la orden (libera el cupo) y NO aprueba", async () => {
    st.attendeeError = true;
    const r = await issueCourtesy(EVENT_ID, null, form());
    expect(r?.error).toBeTruthy();
    expect(st.rpcCalls.map((c) => c.name)).toEqual(["create_pending_order", "fail_order"]);
  });
});
