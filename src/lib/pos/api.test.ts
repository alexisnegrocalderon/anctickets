import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, test as vitest } from "vitest";
import { createHandler, type Query } from "./core";
import { deviceRoutes } from "./device";
import type { MenuReader, ReadItem } from "./menu-scan";
import { panelRoutes, type Invitation, type Person } from "./panel";
import { createReceipts, IssueError, type Draft, type Issuer } from "./receipts";
import { receiptPage } from "./receipt-page";
import { hmac, open, seal } from "./security";
import { eventBar, eventTotals, recentHours } from "./totals";

/** Contra un Postgres de verdad, con los permisos del servidor. Corre con `npm run test:pos`; en `npm test` se salta. */
const host = process.env.POS_TEST_DIR;
const test = vitest.skipIf(!host);
const pool = (user: string) => new Pool({ host, user, database: "postgres" });
const [ownerPool, serverPool] = [pool("postgres"), pool("pos_server")];
const on = (p: Pool): Query => async <T>(text: string, params?: unknown[]) => (await p.query(text, params)).rows as T[];
const [owner, server] = [on(ownerPool), on(serverPool)];

const inbox: Invitation[] = [];
const signed = new Map<string, Person>();
/** Hace de IA: devuelve lo que la prueba le deje aquí. */
let reading: ReadItem[] = [];
const readMenu: MenuReader = async () => reading;
/** Hace de OpenFactura: cuenta las boletas que emite y falla como se le pida. */
const factura = { issued: [] as { id: string; draft: Draft }[], fail: null as IssueError | null, wait: 0 };
const issuer: Issuer = {
  company: async (key) => {
    if (key !== "llave-buena") throw new IssueError("OpenFactura no aceptó esa llave. Cópiala de nuevo.", false);
    return { rut: "76795561-8", name: "Bar Uno SpA", activity: "Bar", address: "Prat 527", city: "Curicó", branch: "1", resolution: "80 de 22-08-2014" };
  },
  issue: async (key, id, _company, draft) => {
    assert.equal(key, "llave-buena");
    if (factura.wait) await new Promise((done) => setTimeout(done, factura.wait));
    if (factura.fail) throw factura.fail;
    const before = factura.issued.findIndex((x) => x.id === id);
    if (before < 0) factura.issued.push({ id, draft });
    const folio = before < 0 ? factura.issued.length : before + 1;
    return { folio, token: `t${folio}`, resolution: "80 de 22-08-2014" };
  },
};
const receipts = createReceipts({ query: server, secret: "prueba", issuer });
const api = createHandler(server, {
  ...deviceRoutes({ query: server, secret: "prueba", readMenu, receipts, later: (work) => work() }),
  ...panelRoutes({
    query: server, secret: "prueba",
    identify: async (request) => signed.get(request.headers.get("x-prueba") ?? "") ?? null,
    invite: async (mail) => { inbox.push(mail); },
    readMenu, receipts,
  }),
});
afterAll(() => Promise.all([ownerPool.end(), serverPool.end()]));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Answer = { status: number; set: string | null } & Record<string, Any>;
type Call = (method: string, path: string, body?: unknown, extra?: Record<string, string>) => Promise<Answer>;

let ip = 0;
/** Un navegador con sus propias cookies. [as] es quien inició sesión en Tickets. */
function browser(as?: string): Call {
  const headers: Record<string, string> = { origin: "https://caja.test", "x-real-ip": `10.0.0.${++ip}`, ...(as ? { "x-prueba": as } : {}) };
  return async (method, path, body, extra = {}) => {
    const res = await api(new Request(`https://caja.test/api/${path}`, {
      method, headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined,
    }));
    const set = res.headers.get("set-cookie");
    if (set) headers.cookie = set.split(";")[0];
    return { status: res.status, set, ...(await res.json()) };
  };
}

/** Una persona con cuenta en Tickets. Con [producer] además es productora. */
async function person(name: string, producer = true, paid = true) {
  const p = { id: randomUUID(), email: `${name}@caja.test`, paid };
  signed.set(name, p);
  await owner("insert into public.profiles (id, email, organizer_name) values ($1, $2, $3)", [p.id, p.email, producer ? `Negocio ${name}` : null]);
  return { ...p, call: browser(name) };
}
async function account(name: string) {
  const p = await person(name);
  const data = await p.call("POST", "caja/business/new", {});
  expect(data.status).toBe(200);
  return { ...p, data };
}
const addEvent = async (organizer: string, title: string) =>
  (await owner<{ id: string }>("insert into public.events (organizer_id, title) values ($1, $2) returning id", [organizer, title]))[0].id;

type Fields = Record<string, unknown>;
async function device(call: Call, pointId: string, extra: Fields = {}) {
  const { code, deviceId } = await call("POST", "caja/device/code", { pointId, name: "Máquina 1" });
  const machine = browser();
  const paired = await machine("POST", "device/pair", { code, version: "0.1", ...extra });
  expect(paired.status).toBe(200);
  const authorization = `Bearer ${paired.token}`;
  return {
    code, deviceId, register: paired.register,
    sync: (sales: Fields[] = [], pickups: Fields[] = [], voids: Fields[] = []) => machine("POST", "device/sync", { version: "0.1", sales, pickups, voids }, { authorization }),
    receipt: (sale: Fields) => machine("POST", "device/receipt", { version: "0.1", sale }, { authorization }),
    pickup: (saleId: string, id: string = randomUUID()) => machine("POST", "device/pickup", { version: "0.1", id, saleId, at: Date.now() }, { authorization }),
  };
}

const sale = (fields: Fields = {}) => ({
  id: randomUUID() as string, number: 1, cashier: "Ana", createdAt: Date.now() - 1000, tip: 500, payment: "CARD", reference: "MP-1", cardLast4: "4242", total: 10_500,
  lines: [{ productId: "x", name: "Piscola", unitPrice: 5_000, quantity: 2 }], ...fields,
});

type Account = Awaited<ReturnType<typeof account>>;
let a: Account, b: Account, point: string;
beforeAll(async () => {
  if (!host) return;
  a = await account("alfa"); b = await account("beta");
  point = a.data.points[0].id;
});

test("la caja nace con el nombre de la productora y un punto para conectar", async () => {
  const p = await person("nueva");
  expect((await p.call("GET", "caja/data")).error).toBe("empty");
  const d = await p.call("POST", "caja/business/new", {});
  expect([d.business.name, d.business.initials, d.role, d.points.map((x: { name: string }) => x.name)]).toEqual(["Negocio nueva", "NN", "owner", ["Barra 1"]]);
  expect((await p.call("GET", "caja/data")).status).toBe(200);
});

test("sin sesión no se entra, y quien no es productora no crea una caja", async () => {
  expect((await browser()("GET", "caja/data")).status).toBe(401);
  const guest = await person("publico", false);
  expect((await guest.call("POST", "caja/business/new", {})).status).toBe(403);
  expect((await guest.call("GET", "caja/sales")).status).toBe(403);
});

test("cada nivel hace solo lo suyo, y se entra con la cuenta de Google, sin enlaces", async () => {
  const { call } = await account("niveles");
  const people: Record<string, Call> = {};
  for (const role of ["viewer", "manager"]) {
    const p = await person(role, false);
    expect((await p.call("GET", "caja/data")).status).toBe(403);
    const r = await call("POST", "caja/people/invite", { email: ` ${role.toUpperCase()}@caja.test`, role });
    expect([r.sent, r.link, inbox.pop()?.to]).toEqual([true, "https://caja.test/dashboard/caja", p.email]);
    expect((await call("POST", "caja/people/invite", { email: p.email, role })).status).toBe(409);
    people[role] = p.call;
    const d = await p.call("GET", "caja/data");
    expect([d.role, d.business.name, d.people, d.canCreate]).toEqual([role, "Negocio niveles", [], false]);
  }
  const can = async (role: string, path: string, body: unknown) => (await people[role]("POST", `caja/${path}`, body)).status;
  expect((await people.viewer("GET", "caja/sales")).status).toBe(200);
  expect(await can("viewer", "category", { name: "X" })).toBe(403);
  expect(await can("viewer", "sale/void", { id: randomUUID() })).toBe(403);
  expect(await can("manager", "category", { name: "X" })).toBe(200);
  const onlyOwner: [string, Fields][] = [["cashier", { name: "Yo", pin: "1111", manager: true }], ["business", { name: "Mío", initials: "M", accent: "#000000" }],
    ["device/code", { pointId: randomUUID(), name: "x" }], ["people/invite", { email: "x@caja.test", role: "owner" }], ["people/role", { email: "manager@caja.test", role: "owner" }],
    ["people/remove", { email: "viewer@caja.test" }], ["business/new", { name: "Otro" }]];
  for (const [path, body] of onlyOwner) {
    expect(await can("manager", path, body), path).toBe(403);
    expect(await can("viewer", path, body), path).toBe(403);
  }
  expect((await call("POST", "caja/people/role", { email: "viewer@caja.test", role: "nada" })).status).toBe(400);
  expect((await call("POST", "caja/people/remove", { email: "viewer@caja.test" })).people.length).toBe(1);
  expect((await people.viewer("GET", "caja/sales")).status).toBe(403); // pierde el acceso al instante
});

test("una persona maneja varios negocios sin que se mezclen", async () => {
  const { call } = await account("duena");
  await call("POST", "caja/category", { name: "De la primera" });
  let d = await call("POST", "caja/business/new", { name: "Ñandú Club" });
  expect([d.business.name, d.business.initials, d.categories, d.points.length, d.businesses.length]).toEqual(["Ñandú Club", "ÑC", [], 1, 2]);
  await call("POST", "caja/category", { name: "De la segunda" });
  const first = d.businesses.find((x: { current: boolean }) => !x.current);
  d = await call("POST", "caja/switch", { id: first.id });
  expect([d.business.name, d.categories.map((c: { name: string }) => c.name)]).toEqual(["Negocio duena", ["De la primera"]]);
  expect((await call("GET", "caja/data")).business.name).toBe("Negocio duena");
  expect((await b.call("POST", "caja/switch", { id: first.id })).status).toBe(404);
  expect((await b.call("GET", "caja/data", undefined, { cookie: `tido_caja=${first.id}` })).business.name).toBe("Negocio beta"); // la cookie no abre puertas
});

test("el punto se une a un evento real de la productora, nunca al de otra", async () => {
  const { call, data, id } = await account("eventos");
  const [mine, other] = [await addEvent(id, "Año nuevo"), await addEvent(b.id, "Ajeno")];
  const pointId = data.points[0].id;
  expect((await call("GET", "caja/data")).events).toEqual([{ id: mine, name: "Año nuevo" }]);
  expect((await call("POST", "caja/point", { id: pointId, name: "Barra", eventId: other })).status).toBe(404);
  const d = await call("POST", "caja/point", { id: pointId, name: "Barra", eventId: mine });
  expect([d.points[0].event, d.points[0].eventId]).toEqual(["Año nuevo", mine]);
  const machine = await device(call, pointId);
  expect(machine.register.event).toBe("Año nuevo");
  const sold = sale();
  await machine.sync([sold]);
  expect(await owner("select event_id from pos.sales where id = $1", [sold.id])).toEqual([{ event_id: mine }]);
  // Si el evento se borra, la venta queda.
  await owner("delete from public.events where id = $1", [mine]);
  expect((await machine.sync()).register.event).toBe(null);
  expect((await call("GET", "caja/sales")).count).toBe(1);
});

test("las ventas de la barra se suman a su evento, sin anuladas ni demos", async () => {
  const { call, data, id } = await account("fiesta");
  const [event, empty] = [await addEvent(id, "Fiesta"), await addEvent(id, "Sin barra")];
  const pointId = data.points[0].id;
  await call("POST", "caja/point", { id: pointId, name: "Barra", eventId: event });
  const [real, demo] = [await device(call, pointId), await device(call, pointId, { demo: true })];
  const [one, two] = [sale(), sale()];
  await real.sync([one, two], [], [{ saleId: two.id, at: Date.now(), by: "Ana" }]);
  await demo.sync([sale()]);
  await call("POST", "caja/point", { id: pointId, name: "Barra", eventId: "" });
  await real.sync([sale()]); // sin evento: suma en la semana, no en la fiesta
  expect(await eventTotals(server, id, [event, empty])).toEqual([{ eventId: event, count: 1, total: 10_000, tips: 500 }]);
  expect((await recentHours(server, id, 7)).reduce((n, h) => n + h.total, 0)).toBe(20_000);
  expect(await eventBar(server, id, event)).toMatchObject({ total: 10_000, products: [{ name: "Piscola", quantity: 2, total: 10_000 }], points: [{ name: "Barra", count: 1, total: 10_000 }] });
  expect(await eventBar(server, id, empty)).toBe(null);
  expect(await eventBar(server, b.id, event)).toBe(null); // otra productora no lo ve
});

test("una productora con ventas no se borra por accidente; sin ventas sí", async () => {
  const [empty, busy] = [await account("vacia"), await account("ocupada")];
  await (await device(busy.call, busy.data.points[0].id)).sync([sale()]);
  await device(empty.call, empty.data.points[0].id);
  await owner("delete from public.profiles where id = $1", [empty.id]);
  await expect(owner("delete from public.profiles where id = $1", [busy.id])).rejects.toThrow(/foreign key/);
});

test("el servidor de la caja no puede leer ni tocar las entradas", async () => {
  for (const text of ["select * from public.events", "select * from public.profiles", "delete from pos.sales", "drop table pos.sales", "update pos.events set name = 'x'"]) {
    await expect(server(text), text).rejects.toThrow(/permission denied|must be owner/);
  }
});

test('otro sitio no puede mandar cambios', async () => {
  for (const origin of ['https://malo.test', 'null', '']) {
    assert.equal((await a.call('POST', 'caja/category', { name: 'X' }, { origin })).status, 403)
  }
})

test('la carta se arma, se ordena y se corrige', async () => {
  let d = await a.call('POST', 'caja/category', { name: 'Tragos' })
  d = await a.call('POST', 'caja/category', { name: 'Cervezas' })
  const [drinks, beers] = d.categories
  await a.call('POST', 'caja/product', { categoryId: drinks.id, name: 'Piscola', price: 5000 })
  d = await a.call('POST', 'caja/product', { categoryId: drinks.id, name: ' Mojito  doble ', price: 6000 })
  assert.deepEqual(d.products.map((p: Any) => p.name), ['Piscola', 'Mojito doble'])
  d = await a.call('POST', 'caja/order', { kind: 'products', ids: [d.products[1].id, d.products[0].id] })
  assert.deepEqual(d.products.map((p: Any) => p.name), ['Mojito doble', 'Piscola'])
  d = await a.call('POST', 'caja/product', { id: d.products[0].id, categoryId: beers.id, name: 'Mojito', price: 6500 })
  assert.equal(d.products.find((p: Any) => p.name === 'Mojito').categoryId, beers.id)
  assert.equal((await a.call('POST', 'caja/category/remove', { id: beers.id })).status, 409)
  await a.call('POST', 'caja/product/remove', { id: d.products.find((p: Any) => p.name === 'Mojito').id })
  d = await a.call('POST', 'caja/category/remove', { id: beers.id })
  assert.deepEqual(d.categories.map((c: Any) => c.name), ['Tragos'])
  for (const price of [-1, 10.5, '5000', null, 20_000_000]) {
    assert.equal((await a.call('POST', 'caja/product', { categoryId: drinks.id, name: 'Malo', price })).status, 400)
  }
})

test('el stock baja al vender, no con la demo, y corregirlo no borra ventas', async () => {
  const { call, data } = await account('stock')
  const category = (await call('POST', 'caja/category', { name: 'Tragos' })).categories[0]
  const save = (fields: Fields) => call('POST', 'caja/product', { categoryId: category.id, name: 'Ron', price: 5000, ...fields })
  const { id } = (await save({ stock: 20 })).products[0]
  const now = async () => (await call('GET', 'caja/data')).products[0].stock
  const [real, demo] = [await device(call, data.points[0].id), await device(call, data.points[0].id, { demo: true })]
  assert.deepEqual([real.register.products[0].stock, real.register.demo, demo.register.demo], [20, false, true])
  const sell = (quantity: number) => sale({ tip: 0, total: 5000 * quantity, lines: [{ productId: id, name: 'Ron', unitPrice: 5000, quantity }] })
  const one = sell(3)
  assert.equal((await real.sync([one, one])).register.products[0].stock, 17)
  await demo.sync([sell(5)])
  assert.equal(await now(), 17)
  // El panel mostraba 17; mientras se escribía 27 (llegaron 10) se vendieron 2.
  await real.sync([sell(2)])
  await save({ id, stock: 27, stockWas: 17 })
  assert.equal(await now(), 25)
  await save({ id, stock: 25, stockWas: 25, price: 5500 }) // cambiar solo el precio no toca el stock
  assert.equal(await now(), 25)
  assert.deepEqual((await call('GET', 'caja/sales')).low, [])
  await save({ id, stock: 0, stockWas: 25 })
  assert.deepEqual((await call('GET', 'caja/sales')).low, [{ name: 'Ron', stock: 0 }])
  await real.sync([sell(1)]) // se vendió sin internet: la venta vale igual
  assert.equal(await now(), -1)
  assert.equal((await save({ id, stock: -1, stockWas: -1, price: 5000 })).status, 200)
  await save({ id, stock: 12, stockWas: -1 })
  assert.equal(await now(), 12)
  await save({ id, stock: null, stockWas: 12 })
  assert.equal(await now(), null)
  await save({ id, stock: 0 })
  assert.equal(await now(), 0)
  for (const stock of [-1, 1.5, '3', 2_000_000]) assert.equal((await save({ id, stock })).status, 400)
})

test('un negocio no puede tocar ni ver lo de otro', async () => {
  const mine = (await a.call('GET', 'caja/data'))
  const product = mine.products[0]; const category = mine.categories[0]
  const own = (await b.call('POST', 'caja/category', { name: 'Mía' })).categories[0]
  const tries: [string, Fields][] = [
    ['product', { id: product.id, categoryId: own.id, name: 'Robado', price: 1 }], ['product', { categoryId: category.id, name: 'Intruso', price: 1 }],
    ['product/remove', { id: product.id }], ['category', { id: category.id, name: 'Robada' }], ['order', { kind: 'products', ids: [product.id] }],
    ['point', { id: point, name: 'Robado' }], ['device/code', { pointId: point, name: 'Intrusa' }],
  ]
  for (const [path, body] of tries) assert.equal((await b.call('POST', `caja/${path}`, body)).status, 404, path)
  assert.deepEqual((await a.call('GET', 'caja/data')).products, mine.products)
  assert.equal((await b.call('GET', 'caja/data')).products.length, 0)
})

test('los PIN no se repiten, no se muestran y se liberan', async () => {
  const d = await a.call('POST', 'caja/cashier', { name: 'Ana', pin: '4821' })
  assert.deepEqual(Object.keys(d.cashiers[0]).sort(), ['id', 'manager', 'name']) // ni el PIN ni su huella
  const ana = d.cashiers.find((c: Any) => c.name === 'Ana')
  assert.equal((await a.call('POST', 'caja/cashier', { name: 'Beto', pin: '4821' })).status, 409)
  assert.equal((await b.call('POST', 'caja/cashier', { name: 'Otra', pin: '4821' })).status, 200) // otro negocio sí puede
  assert.equal((await a.call('POST', 'caja/cashier', { id: ana.id, name: 'Ana María' })).status, 200)
  const machine = await device(a.call, point)
  const inMachine = machine.register.cashiers.find((c: Any) => c.name === 'Ana María')
  assert.equal(inMachine.pinHash, hmac(machine.register.pinKey, '4821')) // así lo revisa la máquina sin internet
  await a.call('POST', 'caja/cashier/remove', { id: ana.id })
  assert.equal((await a.call('POST', 'caja/cashier', { name: 'Beto', pin: '4821' })).status, 200)
  for (const pin of ['123', '12345', 'abcd', 1234, undefined]) assert.equal((await a.call('POST', 'caja/cashier', { name: 'Malo', pin })).status, 400)
})

test('el código conecta una sola máquina y vence', async () => {
  const machine = await device(a.call, point)
  assert.equal(machine.register.point, 'Barra 1')
  assert.equal((await browser()('POST', 'device/pair', { code: machine.code })).status, 400)
  assert.ok((await a.call('GET', 'caja/data')).devices.some((d: Any) => d.id === machine.deviceId))
  const { code } = await a.call('POST', 'caja/device/code', { pointId: point, name: 'Tarde' })
  await owner(`update pos.pairing_codes set expires_at = now() where used_at is null`)
  assert.equal((await browser()('POST', 'device/pair', { code })).status, 400)
})

test('probar códigos al azar se bloquea', async () => {
  const call = browser()
  for (let i = 0; i < 30; i++) assert.equal((await call('POST', 'device/pair', { code: '00000000' })).status, 400)
  assert.equal((await call('POST', 'device/pair', { code: '00000000' })).status, 429)
})

test('las ventas suben una vez y se ven en el panel', async () => {
  const { call, data } = await account('ventas')
  const machine = await device(call, data.points[0].id)
  const one = sale(); const bad = sale({ total: 1 }); const two = sale({ number: 2, tip: 0, total: 10_000, createdAt: Date.now() + 9e6 })
  const first = await machine.sync([one, bad, { id: 'cualquiera' }, two])
  assert.deepEqual(first.saved, [one.id, two.id]) // una mala no frena a las demás
  assert.deepEqual((await machine.sync([one])).saved, [one.id]) // repetida: se confirma, no se duplica
  const r = await call('GET', 'caja/sales')
  assert.deepEqual([r.count, r.subtotal, r.tips], [2, 20_000, 500])
  assert.deepEqual(r.products, [{ name: 'Piscola', quantity: 4, total: 20_000 }])
  assert.equal(r.hours.reduce((n: Any, h: Any) => n + h.count, 0), 2)
  assert.equal(r.last[0].lines[0].name, 'Piscola')
  assert.equal(r.cashiers[0].name, 'Ana')
  assert.equal((await b.call('GET', 'caja/sales')).count, 0)
})

test('happy hour llega a la máquina, se vende con descuento y el panel dice cuánto costó', async () => {
  const { call, data } = await account('happy')
  const category = (await call('POST', 'caja/category', { name: 'Tragos' })).categories[0]
  await call('POST', 'caja/product', { categoryId: category.id, name: 'Ron', price: 5000, stock: 10 })
  const [ron] = (await call('POST', 'caja/product', { categoryId: category.id, name: 'Gin', price: 6000 })).products
  const promo = { name: 'Happy hour', kind: 'two_for_one', days: [5, 4, 5], from: '20:00', to: '01:30', products: [ron.id] }
  let d = await call('POST', 'caja/promo', promo)
  assert.deepEqual([d.promos[0].days, d.promos[0].from, d.promos[0].to, d.promos[0].active], [[4, 5], '20:00', '01:30', true])
  const machine = await device(call, data.points[0].id)
  const now = new Date() // el mismo instante para las dos: si cambia el segundo entre medio, la resta sale mal
  const local = (timeZone: string) => new Date(now.toLocaleString('en-US', { timeZone })).getTime()
  const santiago = local('America/Santiago') - local('UTC')
  assert.equal(machine.register.offset, santiago / 60_000)
  assert.deepEqual(machine.register.promos, [{ name: 'Happy hour', kind: 'two_for_one', value: 0, days: [4, 5], from: 1200, to: 90, products: [ron.id] }])
  const line = { productId: ron.id, name: 'Ron', listPrice: 5000, promo: 'Happy hour' }
  const sold = sale({ tip: 0, total: 5000, lines: [{ ...line, unitPrice: 5000, quantity: 1 }, { ...line, unitPrice: 0, quantity: 1 }] })
  const after = await machine.sync([sold])
  assert.deepEqual([after.saved.length, after.register.products[0].stock], [1, 8]) // el gratis también sale de la bodega
  const r = await call('GET', 'caja/sales')
  assert.deepEqual([r.subtotal, r.promos, r.last[0].lines], [5000, [{ name: 'Happy hour', quantity: 2, discount: 5000 }], [{ name: 'Ron', quantity: 2 }]])
  assert.deepEqual((await machine.pickup(sold.id)).lines, [{ name: 'Ron', quantity: 2 }])
  // Pausada o quitada deja de llegar.
  await call('POST', 'caja/promo', { ...promo, id: d.promos[0].id, kind: 'percent', value: 30, active: false })
  assert.deepEqual((await machine.sync()).register.promos, [])
  for (const bad of [{ kind: 'percent', value: 100 }, { kind: 'percent' }, { kind: 'price', value: -1 }, { days: [] }, { days: [9] }, { to: '20:00' }, { from: '25:00' }, { from: '' }, { products: [] }, { products: ['x'] }, { name: ' ' }]) {
    assert.equal((await call('POST', 'caja/promo', { ...promo, ...bad })).status, 400, JSON.stringify(bad))
  }
  assert.equal((await b.call('POST', 'caja/promo', promo)).status, 404) // productos de otro negocio
  assert.equal((await b.call('POST', 'caja/promo/remove', { id: d.promos[0].id })).status, 404)
  d = await call('POST', 'caja/promo/remove', { id: d.promos[0].id })
  assert.deepEqual(d.promos, [])
})

test('anular saca la venta de los totales, devuelve el stock una vez y deja la devolución pendiente', async () => {
  const { call, data } = await account('anula')
  const category = (await call('POST', 'caja/category', { name: 'Tragos' })).categories[0]
  const { id } = (await call('POST', 'caja/product', { categoryId: category.id, name: 'Ron', price: 5000, stock: 10 })).products[0]
  const machine = await device(call, data.points[0].id)
  const sell = () => sale({ lines: [{ productId: id, name: 'Ron', unitPrice: 5000, quantity: 2 }] })
  const [one, two, unknown] = [sell(), sell(), randomUUID()]
  const at = Date.now()
  const first = await machine.sync([one, two], [], [{ saleId: one.id, at, by: 'Ana' }, { saleId: unknown, at, by: 'Ana' }]) // venta y anulación en el mismo envío
  assert.deepEqual([first.savedVoids, first.register.products[0].stock], [[one.id], 8])
  assert.equal((await machine.sync([], [], [{ saleId: one.id, at, by: 'Ana' }])).register.products[0].stock, 8) // repetida: no devuelve dos veces
  let r = await call('GET', 'caja/sales')
  assert.deepEqual([r.count, r.subtotal, r.voided, r.products[0].quantity], [1, 10_000, { count: 1, total: 10_500 }, 2])
  assert.deepEqual([r.refunds.length, r.refunds[0].total, r.refunds[0].voidedBy, r.refunds[0].reference], [1, 10_500, 'Ana', 'MP-1'])
  assert.equal(r.last.find((s: Any) => s.id === one.id).voidedBy, 'Ana')
  assert.equal((await machine.pickup(one.id)).result, 'voided')
  // Desde el panel: la máquina se entera.
  assert.equal((await call('POST', 'caja/sale/void', { id: two.id })).status, 200)
  const after = await machine.sync()
  assert.deepEqual([after.voided.map((v: Any) => v.saleId).sort(), after.register.products[0].stock], [[one.id, two.id].sort(), 10])
  assert.ok(after.voided.every((v: Any) => Math.abs(v.at - Date.now()) < 60_000))
  assert.equal((await call('POST', 'caja/sale/refunded', { id: one.id })).status, 200)
  assert.equal((await call('POST', 'caja/sale/refunded', { id: one.id })).status, 404)
  r = await call('GET', 'caja/sales')
  assert.deepEqual([r.count, r.refunds.map((x: Any) => x.id)], [0, [two.id]])
  // Otro negocio no puede.
  assert.equal((await b.call('POST', 'caja/sale/void', { id: two.id })).status, 404)
  assert.equal((await b.call('POST', 'caja/sale/refunded', { id: two.id })).status, 404)
  assert.equal((await b.call('GET', 'caja/sales')).refunds.length, 0)
})

test('solo quien está marcado puede anular en la máquina', async () => {
  const { call, data } = await account('jefa')
  await call('POST', 'caja/cashier', { name: 'Ana', pin: '1111' })
  const d = await call('POST', 'caja/cashier', { name: 'Eva', pin: '2222', manager: true })
  assert.deepEqual(d.cashiers.map((c: Any) => c.manager), [false, true])
  assert.deepEqual((await device(call, data.points[0].id)).register.cashiers.map((c: Any) => c.manager), [false, true])
})

test('un voucher se entrega una vez entre todas las barras', async () => {
  const { call, data } = await account('barras')
  const [one, two] = [await device(call, data.points[0].id), await device(call, (await call('POST', 'caja/point', { name: 'Barra 2' })).points.find((p: Any) => p.name === 'Barra 2').id)]
  const sold = sale()
  assert.equal((await two.pickup(sold.id)).result, 'not_found') // todavía no sube
  await one.sync([sold])
  const answers = await Promise.all([one, two, one, two].map((m: Any) => m.pickup(sold.id)))
  assert.deepEqual(answers.map((a: Any) => a.result).sort(), ['already_delivered', 'already_delivered', 'already_delivered', 'delivered'])
  assert.deepEqual(answers[0].lines, [{ name: 'Piscola', quantity: 2 }])
  assert.ok(answers.every((a: Any) => a.at > 0 && ['Barra 1', 'Barra 2'].includes(a.place)))
  const report = await call('GET', 'caja/sales')
  assert.deepEqual([report.picked, report.repeated.length], [1, 0]) // preguntar no cuenta como entrega repetida
  assert.ok(report.last[0].pickedAt)
})

test('si se pierde la respuesta, el mismo retiro no queda como repetido', async () => {
  const { call, data } = await account('perdida')
  const machine = await device(call, data.points[0].id)
  const sold = sale(); const id = randomUUID()
  await machine.sync([sold])
  assert.equal((await machine.pickup(sold.id, id)).result, 'delivered')
  assert.deepEqual((await machine.sync([], [{ id, saleId: sold.id, at: Date.now() }])).savedPickups, [id])
  assert.equal((await call('GET', 'caja/sales')).repeated.length, 0)
})

test('dos barras sin internet entregan el mismo voucher y el panel lo muestra', async () => {
  const { call, data } = await account('sinred')
  const [one, two] = [await device(call, data.points[0].id), await device(call, data.points[0].id)]
  const sold = sale()
  const pickup = () => ({ id: randomUUID(), saleId: sold.id, at: Date.now() - 5000 })
  await one.sync([], [pickup(), { id: 'malo', saleId: 'malo' }]) // el retiro llega antes que la venta
  await two.sync([], [pickup()])
  await one.sync([sold])
  const report = await call('GET', 'caja/sales')
  assert.deepEqual([report.picked, report.repeated.length, report.repeated[0].firstPlace], [1, 1, 'Barra 1'])
})

test('un negocio no puede retirar el voucher de otro', async () => {
  const mine = await device(a.call, point); const other = await device(b.call, b.data.points[0].id)
  const sold = sale()
  await mine.sync([sold])
  const answer = await other.pickup(sold.id)
  assert.deepEqual([answer.result, answer.lines], ['not_found', []])
  assert.equal((await mine.pickup(sold.id)).result, 'delivered')
})

test('una venta de las 3 de la mañana cuenta en la noche anterior', async () => {
  const { call, data } = await account('noche')
  const machine = await device(call, data.points[0].id)
  await machine.sync([sale({ createdAt: Date.parse('2026-12-19T03:00:00-03:00') }), sale({ createdAt: Date.parse('2026-12-19T08:30:00-03:00') })])
  assert.equal((await call('GET', 'caja/sales?day=2026-12-18')).count, 1)
  assert.deepEqual((await call('GET', 'caja/sales?day=2026-12-18')).hours.map((h: Any) => h.hour), [3])
  assert.equal((await call('GET', 'caja/sales?day=2026-12-19')).count, 1)
  assert.equal((await call('GET', 'caja/sales?day=2026-12-18&days=7')).count, 2)
  assert.equal((await call('GET', 'caja/sales?day=ayer')).status, 400)
})

test('las ventas de la demostración no se suman a las reales', async () => {
  const { call, data } = await account('demos')
  const machine = await device(call, data.points[0].id, { demo: true })
  await machine.sync([sale()])
  const real = await call('GET', 'caja/sales')
  assert.deepEqual([real.count, real.hasDemo], [0, true])
  assert.equal((await call('GET', 'caja/sales?demo=1')).count, 1)
})

test('una máquina desconectada deja de recibir y de mandar', async () => {
  const machine = await device(a.call, point)
  assert.equal((await machine.sync()).status, 200)
  await a.call('POST', 'caja/device/remove', { id: machine.deviceId })
  const after = await machine.sync([sale()])
  assert.deepEqual([after.status, after.error], [401, 'unlinked'])
})

test('la máquina recibe el cambio de precio, evento y marca', async () => {
  const machine = await device(a.call, point)
  const d = await a.call('GET', 'caja/data')
  await a.call('POST', 'caja/product', { ...d.products[0], price: 7777 })
  await a.call('POST', 'caja/point', { id: point, name: 'Barra norte', eventId: await addEvent(a.id, 'Año nuevo') })
  await a.call('POST', 'caja/business', { name: 'Alfa', initials: 'af', accent: '#00AA55', checkVouchers: true })
  const { register } = await machine.sync()
  assert.equal(register.products[0].price, 7777)
  assert.deepEqual([machine.register.checkVouchers, register.checkVouchers], [false, true])
  assert.deepEqual([register.point, register.event, register.business.initials, register.business.accent], ['Barra norte', 'Año nuevo', 'AF', '#00AA55'])
  await a.call('POST', 'caja/point', { id: point, name: 'Barra norte', eventId: '' })
  assert.equal((await machine.sync()).register.event, null)
})

test('si la base falla no se cuentan detalles', async () => {
  const broken = createHandler(async () => { throw new Error('postgresql://user:clave@host') }, deviceRoutes({ secret: 'x', readMenu: null, receipts, later: (work) => work(), query: async () => { throw new Error('postgresql://user:clave@host') } }))
  const res = await broken(new Request('https://caja.test/api/device/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }))
  assert.equal(res.status, 503)
  assert.doesNotMatch(await res.text(), /clave/)
})

test("sin plan no se crea ni se usa una caja propia, pero sí la de quien invita", async () => {
  const free = await person("gratis", true, false);
  expect(await free.call("POST", "caja/business/new", {})).toMatchObject({ status: 403, error: "plan" });
  // Una caja creada antes de perder el plan queda guardada y cerrada.
  await owner("insert into pos.businesses (owner_id, name) values ($1, 'Antigua')", [free.id]);
  expect((await free.call("GET", "caja/data")).status).toBe(403);
  expect((await free.call("POST", "caja/category", { name: "Tragos" })).status).toBe(403);
  const boss = await account("conplan");
  await boss.call("POST", "caja/people/invite", { email: free.email, role: "viewer" });
  const seen = await free.call("GET", "caja/data");
  expect(seen).toMatchObject({ status: 200, role: "viewer", canCreate: false });
  expect(seen.businesses).toHaveLength(1);
});

test("un navegador vende como una caja más, sin recibir su llave ni los PIN", async () => {
  const { call, data } = await account("navegador");
  await call("POST", "caja/cashier", { name: "Ana", pin: "1111", manager: false });
  await call("POST", "caja/cashier", { name: "Jefa", pin: "2222", manager: true });
  const { code } = await call("POST", "caja/device/code", { pointId: data.points[0].id, name: "Celular" });
  const web = browser();
  const paired = await web("POST", "device/pair", { code, web: true, version: "web" });
  expect(paired.status).toBe(200);
  expect(paired.set).toMatch(/^tido_equipo=web\..+; Path=\/api\/device; HttpOnly; SameSite=Strict; Max-Age=31536000; Secure$/);
  expect(paired).not.toHaveProperty("token");
  expect(paired.register).not.toHaveProperty("pinKey");
  expect(paired.register.cashiers).toEqual([{ name: "Ana", manager: false }, { name: "Jefa", manager: true }]);

  expect(await web("POST", "device/pin", { pin: "1111" })).toMatchObject({ status: 200, name: "Ana", manager: false });
  expect(await web("POST", "device/pin", { pin: "9999" })).toMatchObject({ status: 403, error: "pin" });

  const one = sale({ payment: "CASH", reference: null, cardLast4: null });
  const first = await web("POST", "device/void", { pin: "2222", saleId: one.id });
  expect(first.status).toBe(409); // todavía no sube
  const synced = await web("POST", "device/sync", { version: "web", sales: [one], voids: [{ saleId: one.id, at: Date.now(), by: "Nadie" }] });
  expect([synced.saved, synced.savedVoids, synced.voided]).toEqual([[one.id], [], []]); // sin PIN no se anula
  expect(synced.register).not.toHaveProperty("pinKey");
  expect((await call("GET", "caja/sales")).cash).toBe(10_500);

  expect((await web("POST", "device/void", { pin: "1111", saleId: one.id })).status).toBe(403);
  expect(await web("POST", "device/void", { pin: "2222", saleId: one.id })).toMatchObject({ status: 200, by: "Jefa" });
  expect(await call("GET", "caja/sales")).toMatchObject({ count: 0, cash: 0, voided: { count: 1 } });
  const other = await device(b.call, b.data.points[0].id);
  const theirs = sale();
  await other.sync([theirs]);
  expect((await web("POST", "device/void", { pin: "2222", saleId: theirs.id })).status).toBe(409); // de otro negocio
});

test("probar PIN al azar en un navegador se bloquea", async () => {
  const { call, data } = await account("azar");
  const { code } = await call("POST", "caja/device/code", { pointId: data.points[0].id, name: "Celular" });
  const web = browser();
  await web("POST", "device/pair", { code, web: true });
  for (let i = 0; i < 20; i++) expect((await web("POST", "device/pin", { pin: "0000" })).status).toBe(403);
  expect((await web("POST", "device/pin", { pin: "0000" })).status).toBe(429);
  expect((await browser()("POST", "device/pin", { pin: "0000" })).error).toBe("unlinked");
});

test("la máquina y el navegador llevan una sola cuenta del evento y un solo stock", async () => {
  const { call, data, id } = await account("juntas");
  const event = await addEvent(id, "Fiesta");
  const pointId = data.points[0].id;
  await call("POST", "caja/point", { id: pointId, name: "Barra", eventId: event });
  const category = (await call("POST", "caja/category", { name: "Tragos" })).categories[0];
  const ron = (await call("POST", "caja/product", { categoryId: category.id, name: "Ron", price: 5000, stock: 10 })).products[0];
  const machine = await device(call, pointId);
  const { code } = await call("POST", "caja/device/code", { pointId, name: "Celular" });
  const web = browser();
  await web("POST", "device/pair", { code, web: true });
  const sell = (quantity: number, payment: string) => sale({ payment, tip: 0, total: 5000 * quantity, lines: [{ productId: ron.id, name: "Ron", unitPrice: 5000, quantity }] });
  await machine.sync([sell(3, "CARD")]);
  const synced = await web("POST", "device/sync", { sales: [sell(2, "CASH")] });
  expect(synced.register.products[0].stock).toBe(5); // ya descuenta lo que vendió la máquina
  expect((await machine.sync()).register.products[0].stock).toBe(5);
  expect(await eventTotals(server, id, [event])).toEqual([{ eventId: event, count: 2, total: 25_000, tips: 0 }]);
  expect(await call("GET", "caja/sales")).toMatchObject({ count: 2, subtotal: 25_000, cash: 10_000 });
});

const PHOTO = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD";
const line = (name: string, price: number | null, category: string): ReadItem => ({ name, price, category });

test("escanear la carta: propone, compara con lo que hay y solo guarda lo revisado", async () => {
  const { call } = await account("escaner");
  let d = await call("POST", "caja/category", { name: "Tragos" });
  d = await call("POST", "caja/product", { categoryId: d.categories[0].id, name: "Piscola", price: 5000, stock: 7 });
  const piscola = d.products[0].id;
  expect(d.scanMenu).toBe(true);

  reading = [line("PISCOLA ", 6000, "tragos"), line("Terremoto", null, "Tragos"), line("Schop  500 ml", 4000, "Cervezas"), line("schop 500 ml", 4500, "cervezas"), line(" ", 1000, "Tragos")];
  const { items } = await call("POST", "caja/menu/read", { image: PHOTO });
  expect(items).toEqual([
    { id: piscola, name: "Piscola", category: "Tragos", price: 6000, was: 5000 },
    { id: null, name: "Terremoto", category: "Tragos", price: null, was: null },
    { id: null, name: "Schop 500 ml", category: "Cervezas", price: 4000, was: null },
  ]);
  expect((await call("GET", "caja/data")).products).toHaveLength(1); // leer no cambia nada

  expect((await call("POST", "caja/menu/save", { items })).status).toBe(400); // falta el precio del terremoto
  items[1].price = 5500;
  for (let i = 0; i < 2; i++) d = await call("POST", "caja/menu/save", { items }); // repetir el envío no duplica
  expect(d.categories.map((c: Any) => c.name)).toEqual(["Tragos", "Cervezas"]);
  expect(d.products.map((p: Any) => [p.name, p.price, p.stock]).sort()).toEqual([["Piscola", 6000, 7], ["Schop 500 ml", 4000, null], ["Terremoto", 5500, null]]);
});

test("escanear la carta: lo que no es una foto, la foto vacía y los productos ajenos", async () => {
  const { call } = await account("escaner2");
  for (const image of [undefined, "", "hola", "/9j/<script>", 5]) expect((await call("POST", "caja/menu/read", { image })).status).toBe(400);
  reading = [];
  expect(await call("POST", "caja/menu/read", { image: PHOTO })).toMatchObject({ status: 422, error: "photo" });
  expect((await call("POST", "caja/menu/save", { items: [] })).status).toBe(400);
  const theirs = await b.call("POST", "caja/category", { name: "De beta" });
  const product = (await b.call("POST", "caja/product", { categoryId: theirs.categories.at(-1).id, name: "Ajeno", price: 100 })).products.find((p: Any) => p.name === "Ajeno");
  const d = await call("POST", "caja/menu/save", { items: [{ id: product.id, name: "Ajeno", category: "Tragos", price: 1 }] });
  expect([d.products, d.categories]).toEqual([[], []]);
  expect((await b.call("GET", "caja/data")).products.find((p: Any) => p.name === "Ajeno").price).toBe(100);
  // Una foto pesa más que cualquier otra solicitud, y solo ahí se acepta.
  reading = [line("Agua", 1500, "Bebidas")];
  expect((await call("POST", "caja/menu/read", { image: PHOTO + "A".repeat(1_000_000) })).status).toBe(200);
  expect((await call("POST", "caja/menu/read", { image: PHOTO + "A".repeat(4_500_000) })).status).toBe(413);
  expect((await call("POST", "caja/menu/save", { items: "A".repeat(1_000_000) })).status).toBe(413);
});

test("escanear la carta desde la máquina: solo con el PIN de quien tiene permiso", async () => {
  const { call, data } = await account("escaner3");
  await call("POST", "caja/cashier", { name: "Ana", pin: "1111", manager: false });
  await call("POST", "caja/cashier", { name: "Jefa", pin: "2222", manager: true });
  const { code } = await call("POST", "caja/device/code", { pointId: data.points[0].id, name: "Máquina" });
  const machine = browser();
  const paired = await machine("POST", "device/pair", { code, version: "0.1" });
  expect(paired.register.scanMenu).toBe(true);
  const headers = { authorization: `Bearer ${paired.token}` };
  reading = [line("Agua", 1500, "Bebidas")];
  const read = (pin: string) => machine("POST", "device/menu/read", { version: "0.1", pin, image: PHOTO }, headers);
  expect((await machine("POST", "device/menu/read", { version: "0.1", pin: "2222", image: PHOTO })).status).toBe(401);
  expect(await read("9999")).toMatchObject({ status: 403, error: "pin" });
  expect((await read("1111")).message).toMatch(/Ana no puede/);
  const { items } = await read("2222");
  expect((await machine("POST", "device/menu/save", { version: "0.1", pin: "1111", items }, headers)).status).toBe(403);
  const saved = await machine("POST", "device/menu/save", { version: "0.1", pin: "2222", items }, headers);
  expect([saved.added, saved.changed, saved.register.products[0].name, saved.register.categories[0].name]).toEqual([1, 0, "Agua", "Bebidas"]);
});

test("escanear la carta tiene un tope por hora", async () => {
  const { call } = await account("escaner4");
  reading = [line("Agua", 1500, "Bebidas")];
  let status = 0;
  for (let i = 0; i <= 40; i++) status = (await call("POST", "caja/menu/read", { image: PHOTO })).status;
  expect(status).toBe(429);
});

// ─── Boletas ───

async function withReceipts(name: string, mode: "cash" | "all" = "cash") {
  factura.fail = null; factura.wait = 0;
  const { call, data } = await account(name);
  const connected = await call("POST", "caja/receipts", { mode, key: "llave-buena" });
  expect(connected.status).toBe(200);
  return { call, data: connected, machine: await device(call, data.points[0].id) };
}
const cash = (fields: Fields = {}) => sale({ createdAt: Date.now(), payment: "CASH", reference: null, cardLast4: null, ...fields });
const issuedFor = (id: string) => factura.issued.filter((x) => x.id === id);
/** Hace como que la venta llegó hace rato y ya se puede reintentar. */
const age = (id: string, time = "1 hour") => Promise.all([
  owner(`update pos.sales set received_at = received_at - interval '${time}' where id = $1`, [id]),
  owner(`update pos.receipts set tried_at = tried_at - interval '${time}', first_at = first_at - interval '${time}' where sale_id = $1`, [id]),
]);

test("la boleta sale en el momento, sin la propina, y repetir el pedido devuelve la misma", async () => {
  const { machine, data } = await withReceipts("boleta-uno");
  expect(data.receipts).toEqual({ mode: "cash", company: "Bar Uno SpA", rut: "76795561-8", missing: 0, problem: null });
  expect(machine.register.receipts).toBe("cash");
  const s = cash({ total: 10_500, lines: [{ productId: "x", name: "Piscola", unitPrice: 5_000, quantity: 2 }, { productId: "x", name: "Piscola", unitPrice: 0, quantity: 1, listPrice: 5_000, promo: "2x1" }] });
  const first = await machine.receipt(s);
  expect(first).toMatchObject({ status: 200, rut: "76.795.561-8", name: "Bar Uno SpA", address: "Prat 527, Curicó", net: 8_403, tax: 1_597, resolution: "80 de 22-08-2014" });
  expect(first.url).toMatch(/^https:\/\/caja\.test\/boleta\/[\w-]{22}$/);
  expect(await machine.receipt(s)).toEqual(first);
  expect((await machine.sync([s])).saved).toEqual([s.id]);
  const [doc] = issuedFor(s.id as string);
  expect([issuedFor(s.id as string).length, doc.draft.total, doc.draft.lines]).toEqual([1, 10_000, [{ name: "Piscola", price: 5_000, quantity: 2 }]]);
  const code = first.url.split("/").pop();
  const view = (await receipts.view(code))!;
  expect(view).toMatchObject({ folio: first.folio, tip: 500, lines: [{ name: "Piscola", price: 5_000, quantity: 2 }] });
  const html = receiptPage({ ...view, name: "Bar <b>Uno</b>" });
  for (const text of [`N° ${first.folio}`, "$10.000", "$8.403", "$1.597", "Propina aparte: $500", "Bar &lt;b&gt;Uno"]) expect(html).toContain(text);
  expect(await receipts.view("inventado")).toBeNull();
});

test("dos pedidos a la vez emiten una sola boleta", async () => {
  const { machine } = await withReceipts("boleta-dos");
  const s = cash();
  factura.wait = 60;
  const answers = await Promise.all([machine.receipt(s), machine.receipt(s), machine.receipt(s)]);
  factura.wait = 0;
  expect(answers.filter((x) => x.status === 200).length).toBe(1);
  expect(answers.filter((x) => x.status === 409).length).toBe(2);
  expect(issuedFor(s.id).length).toBe(1);
});

test("en solo efectivo la tarjeta no lleva boleta, y en ambas sí", async () => {
  const { call, machine } = await withReceipts("boleta-tres");
  const card = sale({ createdAt: Date.now() });
  expect((await machine.receipt(card)).status).toBe(409);
  await age(card.id);
  await machine.sync();
  expect(issuedFor(card.id).length).toBe(0);
  const all = await call("POST", "caja/receipts", { mode: "all" });
  expect([all.receipts.mode, all.receipts.missing]).toEqual(["all", 0]); // la de antes no cuenta
  expect((await machine.receipt(sale({ number: 2, createdAt: Date.now() }))).status).toBe(200);
});

test("si OpenFactura se cae, la venta queda guardada y la boleta sale sola después", async () => {
  const { call, machine } = await withReceipts("boleta-cuatro");
  const s = cash();
  factura.fail = new IssueError("OpenFactura no respondió.", true);
  expect(await machine.receipt(s)).toMatchObject({ status: 502, message: "OpenFactura no respondió." });
  expect((await call("GET", "caja/data")).receipts).toMatchObject({ missing: 1, problem: "OpenFactura no respondió." });
  expect((await call("GET", "caja/sales")).count).toBe(1);
  factura.fail = null;
  await machine.sync();
  expect(issuedFor(s.id).length).toBe(0); // recién se intentó: espera un poco
  await age(s.id);
  await machine.sync();
  expect(issuedFor(s.id).length).toBe(1);
  expect((await call("GET", "caja/data")).receipts).toMatchObject({ missing: 0, problem: null });
});

test("el efectivo vendido sin internet recibe su boleta al llegar, y el panel puede apurarla", async () => {
  const { call, machine } = await withReceipts("boleta-cinco");
  const [one, two] = [cash(), cash({ number: 2 })];
  await machine.sync([one, two]);
  expect((await call("GET", "caja/data")).receipts.missing).toBe(2);
  await age(one.id);
  await machine.sync();
  expect([issuedFor(one.id).length, issuedFor(two.id).length]).toEqual([1, 0]);
  expect((await call("POST", "caja/receipts/issue", {})).receipts.missing).toBe(0);
  expect(issuedFor(two.id).length).toBe(1);
});

test("un envío sin respuesta de hace más de un día no se repite, para no emitir dos veces", async () => {
  const { call, machine } = await withReceipts("boleta-seis");
  const s = cash();
  factura.fail = new IssueError("OpenFactura no respondió.", true);
  await machine.receipt(s);
  factura.fail = null;
  await age(s.id, "25 hours");
  expect((await machine.receipt(s)).status).toBe(409);
  expect((await call("POST", "caja/receipts/issue", {})).receipts.missing).toBe(1);
  expect(issuedFor(s.id).length).toBe(0);
});

test("la demostración, lo anulado y lo gratis nunca emiten", async () => {
  const { call, data, machine } = await withReceipts("boleta-siete", "all");
  const demo = await device(call, data.points[0].id, { demo: true });
  expect(demo.register.receipts).toBe("all"); // muestra la pregunta, con una boleta de ejemplo
  const tried = cash();
  expect((await demo.receipt(tried)).status).toBe(409);
  const free = cash({ number: 3, tip: 0, total: 0, lines: [{ productId: "x", name: "Cortesía", unitPrice: 0, quantity: 1 }] });
  expect((await machine.receipt(free)).status).toBe(409);
  const gone = cash({ number: 4 });
  await machine.sync([gone], [], [{ saleId: gone.id, at: Date.now(), by: "Ana" }]);
  expect((await machine.receipt(gone)).status).toBe(409);
  await Promise.all([tried, free, gone].map((x) => age(x.id as string)));
  await machine.sync();
  expect([tried, free, gone].flatMap((x) => issuedFor(x.id as string))).toEqual([]);
});

test("solo el dueño conecta la llave, que no vuelve a salir ni queda legible en la base", async () => {
  const { call, machine } = await withReceipts("boleta-ocho");
  const helper = await person("boleta-ayuda", false);
  await call("POST", "caja/people/invite", { email: helper.email, role: "manager" });
  expect((await helper.call("POST", "caja/receipts", { mode: "none" })).status).toBe(403);
  expect((await helper.call("GET", "caja/data")).receipts).toBeNull();
  expect((await call("POST", "caja/receipts", { mode: "all", key: "mala" })).message).toMatch(/no aceptó/);
  expect(JSON.stringify(await call("GET", "caja/data"))).not.toContain("llave-buena");
  expect(JSON.stringify(await owner("select * from pos.receipt_settings"))).not.toContain("llave-buena");
  const off = await call("POST", "caja/receipts", { mode: "none" });
  expect(off.receipts.mode).toBe("none");
  expect((await machine.receipt(cash())).status).toBe(409);
  expect(open("a", seal("a", "ñandú"))).toBe("ñandú");
  expect(() => open("b", seal("a", "ñandú"))).toThrow();
});
