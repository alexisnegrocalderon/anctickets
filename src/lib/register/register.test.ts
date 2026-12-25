import { describe, expect, it } from "vitest";
import * as rules from "./rules";
import type { Register, RegisterPromo, Sale } from "./rules";
import { createStore, shiftOf } from "./store";

const local = (text: string) => Date.parse(`${text}:00Z`) / 60_000;
const promo = (fields: Partial<RegisterPromo> = {}): RegisterPromo => ({ name: "Happy hour", kind: "two_for_one", value: 0, days: [5], from: 1320, to: 120, products: ["a"], ...fields });
const register = (fields: Partial<Register> = {}): Register => ({
  business: { id: "n1", name: "Club", initials: "C", accent: "#95bd88" }, demo: false, point: "Barra 1", event: null, categories: [{ id: "c", name: "Tragos" }],
  products: [{ id: "a", name: "Piscola", categoryId: "c", price: 5000, stock: 3 }, { id: "b", name: "Agua", categoryId: "c", price: 1500, stock: null }],
  offset: 0, promos: [], cashiers: [{ name: "Ana", manager: false }], ...fields,
});
const piscola = register().products[0];

describe("cuentas (las mismas de la app de la máquina)", () => {
  it("la promoción cruza la medianoche como el día en que partió", () => {
    // 18 de diciembre de 2026: viernes
    for (const yes of ["2026-12-18T22:00", "2026-12-18T23:59", "2026-12-19T00:00", "2026-12-19T01:59"]) expect(rules.isActive(promo(), local(yes)), yes).toBe(true);
    for (const no of ["2026-12-18T01:00", "2026-12-19T02:00", "2026-12-19T22:30"]) expect(rules.isActive(promo(), local(no)), no).toBe(false);
    const evening = promo({ from: 1080, to: 1260 });
    expect(["2026-12-18T17:59", "2026-12-18T18:00", "2026-12-18T20:59", "2026-12-18T21:00"].map((t) => rules.isActive(evening, local(t)))).toEqual([false, true, true, false]);
  });

  it("el descuento va a la decena, nunca sube un precio y gana el mejor", () => {
    const p = { ...piscola, price: 4990 };
    expect(rules.priced(p, [promo({ kind: "percent", value: 30 })]).price).toBe(3490);
    expect(rules.priced(p, [promo({ kind: "price", value: 6000 })])).toMatchObject({ price: 4990, offer: null });
    expect(rules.priced(p, [promo({ kind: "misterio" })]).offer).toBe(null);
    expect(rules.priced(p, [promo({ name: "20%", kind: "percent", value: 20 }), promo()]).offer?.promo).toBe("Happy hour");
    expect(rules.priced(p, [promo({ name: "70%", kind: "percent", value: 70 }), promo()]).offer?.promo).toBe("70%");
  });

  it("2x1 cobra la mitad y la suma cuadra", () => {
    const three = [{ product: rules.priced(piscola, [promo()]), quantity: 3 }];
    expect(rules.subtotalOf(three)).toBe(10_000);
    const lines = rules.toSaleLines(three);
    expect(lines.map((l) => [l.unitPrice, l.quantity, l.listPrice, l.promo])).toEqual([[5000, 2, 5000, "Happy hour"], [0, 1, 5000, "Happy hour"]]);
    expect(rules.itemsOf(lines)).toEqual([{ name: "Piscola", quantity: 3 }]);
    expect(rules.toSaleLines([{ ...three[0], quantity: 1 }])).toEqual([{ productId: "a", name: "Piscola", unitPrice: 5000, quantity: 1 }]);
  });

  it("sugiere billetes que alcanzan", () => {
    expect(rules.cashOptions(13_500)).toEqual([14_000, 15_000, 20_000]);
    expect(rules.cashOptions(20_000)).toEqual([]);
    expect(rules.cashOptions(1_500)).toEqual([2_000, 5_000, 10_000]);
    expect(rules.tipFor(16_555, 10)).toBe(1656);
  });
});

function setup(first: Register = register()) {
  const files = new Map<string, string>();
  const server = { down: false, unlinked: false, register: first, sales: new Map<string, Sale>(), voided: [] as unknown[], calls: [] as string[] };
  let time = Date.parse("2026-12-18T15:00:00Z");
  let ids = 0;
  const make = () => createStore({
    storage: { getItem: (k) => files.get(k) ?? null, setItem: (k, v) => void files.set(k, v) },
    now: () => time, newId: () => `v${++ids}`,
    fetch: async (path, init) => {
      const name = path.split("/").pop()!;
      const body = JSON.parse(init.body as string);
      server.calls.push(name);
      if (server.down) throw new TypeError("red");
      if (server.unlinked && name !== "pair") return Response.json({ error: "unlinked", message: "Desconectada" }, { status: 401 });
      if (name === "pin") return body.pin === "1111" ? Response.json({ name: "Ana", manager: false }) : Response.json({ error: "pin", message: "No es" }, { status: 403 });
      if (name === "void") return Response.json({ by: "Jefa", at: time });
      const saved = (body.sales ?? []).map((s: Sale) => { server.sales.set(s.id, s); return s.id; });
      return Response.json({ saved, voided: server.voided, register: server.register });
    },
  });
  const store = make();
  store.load();
  const open = async () => { await store.pair("12345678"); await store.enter("1111"); await store.sync(); return store; };
  return { store, make, open, files, server, wait: (ms: number) => { time += ms; } };
}

describe("la caja del navegador", () => {
  it("vende, sube la venta y no deja vender más de lo que queda", async () => {
    const { open, server } = setup();
    const store = await open();
    for (let i = 0; i < 3; i++) expect(store.add("a")).toBe(null);
    expect(store.add("a")).toBe("No queda más Piscola.");
    const sale = store.pay("CASH", 15_000);
    expect(sale).toMatchObject({ number: 1, cashier: "Ana", total: 15_000, payment: "CASH" });
    expect(store.get().cart).toEqual([]);
    expect(store.add("a")).toBe("Piscola está agotado."); // aunque el servidor todavía no lo sepa
    await store.sync();
    expect(server.sales.get(sale.id)).toMatchObject({ total: 15_000, lines: [{ productId: "a", quantity: 3 }] });
    expect(store.get().sales[0].synced).toBe(true);
  });

  it("sin internet sigue vendiendo, aguanta una recarga y sube después", async () => {
    const { open, make, server, wait } = setup();
    const store = await open();
    server.down = true;
    store.add("b"); store.pay("CARD", 1500);
    await store.sync();
    store.add("b");
    expect(store.get().online).toBe(false);
    const again = make(); // se recargó la página
    again.load();
    expect(again.get()).toMatchObject({ cashier: "Ana", cart: [{ quantity: 1 }] });
    again.pay("CARD", 1500);
    await again.sync();
    expect(server.sales.size).toBe(0);
    server.down = false;
    wait(15_000);
    again.tick(false);
    await again.sync();
    expect([...server.sales.values()].map((s) => s.number)).toEqual([1, 2]);
    expect(again.get().online).toBe(true);
  });

  it("si lo desconectan, las ventas que faltan esperan y suben al conectarlo de nuevo", async () => {
    const { open, server } = setup();
    const store = await open();
    server.down = true;
    store.add("b"); store.pay("CASH", 1500);
    await store.sync();
    server.down = false; server.unlinked = true;
    await store.sync();
    expect([store.get().register, store.get().sales.length, server.sales.size]).toEqual([null, 1, 0]);
    server.unlinked = false;
    await store.pair("12345678");
    await store.sync();
    expect(server.sales.size).toBe(1);
  });

  it("no cobra algo distinto a lo que se mostró", async () => {
    const { open, make } = setup();
    const store = await open();
    store.add("b");
    const other = make(); other.load(); other.add("b"); // otra pestaña
    expect(() => store.pay("CASH", 1500)).toThrow(/cambió/);
    expect(store.get().sales).toEqual([]);
  });

  it("si el equipo no puede guardar, no hay venta", async () => {
    const { open, files } = setup();
    const store = await open();
    store.add("b");
    files.set = () => { throw new Error("sin espacio"); };
    expect(() => store.pay("CASH", 1500)).toThrow("sin espacio");
    expect([store.get().cart.length, store.get().sales.length]).toEqual([1, 0]);
  });

  it("anula, cierra el turno y sigue la numeración", async () => {
    const { open } = setup();
    const store = await open();
    store.add("b"); const one = store.pay("CASH", 1500);
    store.add("b"); store.pay("CARD", 1500);
    await store.void(one.id, "2222");
    expect(rules.totalsOf(shiftOf(store.get()))).toMatchObject({ count: 1, cash: 0, card: 1500, voided: 1 });
    store.closeShift();
    expect([store.get().cashier, shiftOf(store.get()).length]).toEqual([null, 0]);
    await store.enter("1111");
    store.add("b");
    expect(store.pay("CASH", 1500).number).toBe(3);
  });

  it("un PIN equivocado no entra, y una persona que ya no está sale sola", async () => {
    const { open, store, server } = setup();
    await store.pair("12345678");
    await expect(store.enter("0000")).rejects.toMatchObject({ code: "pin" });
    await open();
    server.register = register({ cashiers: [] });
    await store.sync();
    expect(store.get().cashier).toBe(null);
  });
});
