import * as rules from "./rules";
import type { CartLine, Payment, Register, Sale } from "./rules";

/**
 * La caja del navegador. Todo queda escrito en el equipo antes de mostrarse, y sube al servidor cuando hay internet: una venta no se
 * pierde si se corta la red, se recarga la página o se apaga el celular. El servidor reconoce las repetidas por su id.
 */

const KEY = "tido-caja-1";
const KEEP = 3 * 86_400_000; // las ventas que ya subieron se guardan tres días
const FRESH = 60_000;
const JUST_NOW = 5_000;
const IN_USE = 10 * 60_000; // sin nadie vendiendo no se consulta: la base también descansa
const MAX_SALES = 50;
const VERSION = "web";

type Saved = {
  register: Register | null;
  cashier: string | null;
  cart: CartLine[];
  tip: number;
  sales: Sale[];
  last: number;
};
export type State = Saved & { ready: boolean; online: boolean };

const EMPTY: Saved = { register: null, cashier: null, cart: [], tip: 0, sales: [], last: 0 };
const START: State = { ...EMPTY, ready: false, online: true };

export class Refused extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}
const OFFLINE = "offline";

type Tools = {
  storage: Pick<Storage, "getItem" | "setItem">;
  fetch: (path: string, init: RequestInit) => Promise<Response>;
  now: () => number;
  newId: () => string;
};

/** Las ventas del negocio en que está conectado este equipo. */
const mine = ({ register, sales }: Saved) => (register ? sales.filter((s) => rules.isFrom(register, s)) : []);

export function createStore({ storage, fetch, now, newId }: Tools) {
  let state = START;
  const listeners = new Set<() => void>();
  let busy: Promise<void> | null = null;
  let lastOk = 0;
  let lastUse = 0;

  const publish = (next: State) => { state = next; listeners.forEach((l) => l()); };

  function stored(): Saved {
    try {
      const value: unknown = JSON.parse(storage.getItem(KEY) ?? "null");
      if (value && typeof value === "object") return { ...EMPTY, ...value };
    } catch { /* ilegible: se parte de cero */ }
    return EMPTY;
  }

  /** Otra pestaña pudo vender: se cambia lo guardado, no lo que esta pestaña recuerda. Si no se puede guardar, lanza y nada cambia. */
  function change(work: (saved: Saved) => Partial<Saved>) {
    const saved = stored();
    const next = { ...saved, ...work(saved) };
    storage.setItem(KEY, JSON.stringify(next));
    publish({ ...state, ...next });
  }

  async function ask<T>(path: string, body: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`/api/device/${path}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: VERSION, ...body }), signal: AbortSignal.timeout(12_000),
      });
    } catch {
      publish({ ...state, online: false });
      throw new Refused("Sin internet. Revisa la conexión y prueba de nuevo.", OFFLINE);
    }
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      if (!state.online) publish({ ...state, online: true });
      return data as T;
    }
    // Solo el servidor propio, y con su código, puede desconectar: el wifi de un local también responde errores.
    if (res.status === 401 && data?.error === "unlinked") change(() => ({ register: null, cashier: null, cart: [], tip: 0 }));
    // Una respuesta que no es del servidor (portal de wifi) o una caída cuentan como estar sin conexión.
    const down = !data || res.status >= 500;
    if (state.online === down) publish({ ...state, online: !down });
    throw new Refused(data?.message ?? "Sin conexión con TIDO. Prueba de nuevo.", down ? OFFLINE : (data.error ?? "problem"));
  }

  const waiting = (saved: Saved) => mine(saved).filter((s) => !s.synced);

  async function upload() {
    let more = true;
    while (more) {
      const batch = waiting(stored()).slice(0, MAX_SALES);
      const { saved, voided, register } = await ask<{ saved: string[]; voided: { saleId: string; by: string; at: number }[]; register: Register }>("sync", {
        sales: batch.map(({ id, number, cashier, createdAt, lines, tip, total, payment }) => ({ id, number, cashier, createdAt, lines, tip, total, payment })),
      });
      const done = new Set(saved);
      const voids = new Map(voided.map((v) => [v.saleId, { by: v.by, at: v.at }]));
      change((s) => ({
        register,
        // Si sacaron a la persona del equipo, su turno termina apenas no haya un pedido abierto.
        cashier: s.cart.length || register.cashiers.some((c) => c.name === s.cashier) ? s.cashier : null,
        sales: s.sales
          .map((sale) => ({ ...sale, synced: sale.synced || done.has(sale.id), voided: sale.voided ?? voids.get(sale.id) ?? null }))
          .filter((sale) => !sale.synced || !sale.closed || now() - sale.createdAt < KEEP),
      }));
      lastOk = now();
      more = batch.length === MAX_SALES && done.size > 0;
    }
  }

  const sync = (): Promise<void> => {
    if (!stored().register) return Promise.resolve();
    // Lo que se vendió mientras viajaba la respuesta sube en la vuelta siguiente.
    busy ??= upload().catch(() => undefined).finally(() => { busy = null; });
    return busy;
  };

  const store = {
    subscribe(listener: () => void) { listeners.add(listener); return () => void listeners.delete(listener); },
    get: () => state,
    start: () => START,
    /** Lee lo guardado: al abrir, y cuando otra pestaña cambia algo. */
    load() { publish({ ...state, ...stored(), ready: true }); },

    /** [demo]: para practicar, sin que cuente. */
    async pair(code: string, demo = false) {
      const { register } = await ask<{ register: Register }>("pair", { code, web: true, demo });
      change(() => ({ register, cashier: null, cart: [], tip: 0 }));
      lastOk = now();
      void sync(); // por si quedaron ventas de antes de desconectarse
    },
    async enter(pin: string) {
      const { name } = await ask<{ name: string }>("pin", { pin });
      lastUse = now();
      change(() => ({ cashier: name }));
      void sync();
    },
    /** Deja la caja con PIN sin cerrar el turno. */
    lock() { change(() => ({ cashier: null })); },

    /** Devuelve por qué no se pudo agregar, o null. */
    add(id: string): string | null {
      const { register, cart, sales } = stored();
      const product = register?.products.find((p) => p.id === id);
      if (!register || !product) return null;
      const left = rules.stockLeft(register, sales).get(id);
      const inCart = rules.quantityOf(cart, id);
      if (left !== undefined && left <= inCart) return inCart ? `No queda más ${product.name}.` : `${product.name} está agotado.`;
      lastUse = now();
      change((s) => ({ cart: rules.addTo(s.cart, rules.priced(product, rules.activePromos(register, now()))) }));
      return null;
    },
    remove(id: string) { change((s) => { const cart = rules.takeFrom(s.cart, id); return { cart, tip: cart.length ? s.tip : 0 }; }); },
    clear() { change(() => ({ cart: [], tip: 0 })); },
    setTip(tip: number) { change(() => ({ tip })); },

    /** Antes de cobrar: lo que otra caja vendió recién puede ser lo último que quedaba. */
    refresh() { if (now() - lastOk > JUST_NOW) void sync(); },

    /** Anota la venta ya cobrada y la devuelve. [expected]: lo que se mostró y se cobró. */
    pay(payment: Payment, expected: number): Sale {
      let sale: Sale | null = null;
      change((s) => {
        const subtotal = rules.subtotalOf(s.cart);
        const tip = rules.tipFor(subtotal, s.tip);
        if (!s.register || !s.cashier || !s.cart.length || subtotal + tip !== expected) throw new Refused("El pedido cambió en otra pestaña. Revísalo antes de cobrar.", "changed");
        sale = {
          id: newId(), business: s.register.business.id, demo: s.register.demo, number: s.last + 1, cashier: s.cashier, createdAt: now(),
          lines: rules.toSaleLines(s.cart), tip, total: subtotal + tip, payment, synced: false, closed: false, voided: null,
        };
        return { sales: [...s.sales, sale], last: sale.number, cart: [], tip: 0 };
      });
      lastUse = now();
      void (busy ?? Promise.resolve()).then(sync);
      return sale!;
    },

    async void(saleId: string, pin: string) {
      if (stored().sales.some((s) => s.id === saleId && !s.synced)) await (busy ?? Promise.resolve()).then(sync);
      const voided = await ask<{ by: string; at: number }>("void", { saleId, pin });
      change((s) => ({ sales: s.sales.map((x) => (x.id === saleId ? { ...x, voided } : x)) }));
      void sync(); // vuelve con el stock corregido
    },

    closeShift() {
      change((s) => ({ cashier: null, cart: [], tip: 0, sales: s.sales.map((x) => (s.register && rules.isFrom(s.register, x) ? { ...x, closed: true } : x)) }));
      void sync();
    },

    /** Se llama cada pocos segundos. */
    tick(visible: boolean) {
      const pending = waiting(stored()).length > 0;
      if (pending || (visible && now() - lastOk > FRESH && now() - lastUse < IN_USE)) void sync();
    },
    /** Alguien volvió a mirar la caja, o volvió el internet. */
    wake() { lastUse = now(); if (now() - lastOk > JUST_NOW) void sync(); },
    sync,
  };
  return store;
}

export type Store = ReturnType<typeof createStore>;
export const shiftOf = (state: Saved) => mine(state).filter((s) => !s.closed);
export const pendingOf = (state: Saved) => state.sales.filter((s) => !s.synced);
