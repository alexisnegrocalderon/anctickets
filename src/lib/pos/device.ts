import { errorCode, json, Problem, type Allow, type Body, type Query, type Route } from "./core";
import { saveMenu, SCANS, scanMenu, type MenuReader } from "./menu-scan";
import type { Receipts } from "./receipts";
import { hash, hmac, newToken, pinKey } from "./security";
import { id, isId, pin } from "./validate";

/**
 * Lo que hablan los equipos que venden: conectarse, subir ventas y revisar retiros. Son dos: la app de la máquina, que manda su
 * llave en cada llamada, y la caja del navegador (/vender), que la lleva en una cookie que la página no puede leer.
 */

const COOKIE = "tido_equipo";
/** Marca la llave de un navegador. La máquina revisa los PIN sin internet; un navegador no recibe cómo: los revisa el servidor. */
const WEB = "web.";
const cookieOf = (request: Request) => request.headers.get("cookie")?.match(/(?:^|;\s*)tido_equipo=([\w.-]+)/)?.[1];
const cookie = (token: string, url: URL) =>
  ({ "set-cookie": `${COOKIE}=${token}; Path=/api/device; HttpOnly; SameSite=Strict; Max-Age=31536000${url.protocol === "https:" ? "; Secure" : ""}` });

const MAX_SALES = 50;
const MAX_PICKUPS = 200;
const MAX_VOIDS = 200;

/** Todo lo que la caja necesita para vender, en una sola consulta. */
const REGISTER = `select json_build_object(
  'business', json_build_object('id', b.id, 'name', b.name, 'initials', b.initials, 'accent', b.accent),
  'checkVouchers', b.check_vouchers, 'demo', d.demo,
  -- Una caja de demostración siempre muestra cómo es la boleta; la inventa ella y no se emite nada.
  'receipts', case when d.demo then 'all' else (select case when c.card_since is not null then 'all' when c.cash_since is not null then 'cash' end from pos.receipt_settings c where c.business_id = b.id) end,
  'point', p.name, 'event', e.name,
  'categories', coalesce((select json_agg(json_build_object('id', c.id, 'name', c.name) order by c.position, c.name) from pos.categories c
    where c.business_id = b.id and c.archived_at is null
      and exists (select 1 from pos.products x where x.category_id = c.id and x.archived_at is null)), '[]'),
  'products', coalesce((select json_agg(json_build_object('id', x.id, 'name', x.name, 'categoryId', x.category_id, 'price', x.price, 'stock', x.stock) order by x.position, x.name)
    from pos.products x join pos.categories c on c.id = x.category_id where x.business_id = b.id and x.archived_at is null and c.archived_at is null), '[]'),
  -- La máquina calcula la hora de Chile con esto: las reglas de horario de un Android antiguo pueden estar vencidas.
  'offset', (extract(epoch from (now() at time zone 'America/Santiago') - (now() at time zone 'UTC')) / 60)::int,
  'promos', coalesce((select json_agg(json_build_object('name', o.name, 'kind', o.kind, 'value', o.value, 'days', o.days,
      'from', extract(hour from o.starts)::int * 60 + extract(minute from o.starts)::int, 'to', extract(hour from o.ends)::int * 60 + extract(minute from o.ends)::int,
      'products', o.product_ids) order by o.created_at) from pos.promos o where o.business_id = b.id and o.active and o.archived_at is null), '[]'),
  'cashiers', coalesce((select json_agg(json_build_object('name', k.name, 'pinHash', k.pin_hash, 'manager', k.role = 'manager') order by k.name) from pos.cashiers k where k.business_id = b.id and k.active), '[]')
) register from pos.devices d join pos.businesses b on b.id = d.business_id join pos.points p on p.id = d.point_id left join pos.events e on e.id = p.event_id where d.id = $1`;

/** Un dato malo en una venta no puede impedir que suban las demás; una falla de la base sí corta todo. */
const isBadData = (error: unknown) => /^(P0001|22|23)/.test(errorCode(error) ?? "");

type Device = { id: string; business_id: string; web: boolean };
const list = (value: unknown, max: number) => (Array.isArray(value) ? (value.slice(0, max) as (Body | null)[]) : []);

export function deviceRoutes({ query, secret, readMenu, receipts, later }: { query: Query; secret: string; readMenu: MenuReader | null; receipts: Receipts; /** Trabajo que sigue después de responder. */ later: (work: () => Promise<unknown>) => unknown }): Record<string, Route> {
  async function register(device: Device) {
    const [row] = await query<{ register: Record<string, unknown> }>(REGISTER, [device.id]);
    const data = { ...row.register, receipts: row.register.receipts ?? "none", scanMenu: readMenu !== null };
    if (!device.web) return { ...data, pinKey: pinKey(secret, device.business_id) };
    const cashiers = row.register.cashiers as { name: string; manager: boolean }[];
    return { ...data, cashiers: cashiers.map(({ name, manager }) => ({ name, manager })) };
  }

  const version = (body: Body) => String(body.version ?? "").slice(0, 40);

  async function known(request: Request, body: Body) {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? cookieOf(request) ?? "";
    const [device] = await query<Device>(
      "update pos.devices set last_seen_at = now(), app_version = $2 where token_hash = $1 and blocked_at is null returning id, business_id",
      [hash(token), version(body)],
    );
    if (!device) throw new Problem(401, "Esta máquina ya no está conectada", "unlinked");
    return { ...device, web: token.startsWith(WEB) };
  }

  /** Quién es, según su PIN. Cuenta cada intento: son solo 10.000 combinaciones. */
  async function whoIs(device: Device, value: unknown, allow: Allow) {
    await allow(`pin:${device.id}`, 20, 5);
    const [person] = await query<{ name: string; manager: boolean }>(
      "select name, role = 'manager' manager from pos.cashiers where business_id = $1 and pin_hash = $2 and active",
      [device.business_id, hmac(pinKey(secret, device.business_id), pin(value))],
    );
    if (!person) throw new Problem(403, "Ese PIN no es de tu equipo", "pin");
    return person;
  }

  /** La carta la cambia quien también puede anular ventas. */
  async function menuManager(request: Request, body: Body, allow: Allow) {
    const device = await known(request, body);
    const person = await whoIs(device, body.pin, allow);
    if (!person.manager) throw new Problem(403, `${person.name} no puede cambiar la carta. Se activa en el panel, en Equipo.`, "pin");
    return device;
  }

  /** Un reloj adelantado no puede dejar nada en el futuro. */
  const pastTime = (value: unknown) => Math.min(Number(value) || Date.now(), Date.now());
  const pastDate = (value: unknown) => new Date(pastTime(value)).toISOString();

  /** Guarda uno por uno y devuelve los que quedaron, para que la máquina deje de mandarlos. */
  async function saveEach(items: (Body | null)[], key: string, what: string, save: (item: Body) => Promise<unknown>) {
    const saved: string[] = [];
    for (const item of items) {
      const itemId = item?.[key];
      if (!item || !isId(itemId)) continue;
      try {
        await save(item);
        saved.push(itemId);
      } catch (error) {
        if (!isBadData(error)) throw error;
        console.error(`${what} sin aceptar`, itemId, errorCode(error));
      }
    }
    return saved;
  }

  const recordSale = (device: Device, sale: Body) =>
    query("select pos.record_sale($1, $2::jsonb)", [device.id, JSON.stringify({ ...sale, createdAt: pastTime(sale.createdAt) })]);

  return {
    "POST device/pair": async ({ body, ip, allow, url }) => {
      await allow(`pair:${ip}`, 30, 15); // todos los equipos de un evento salen por el mismo wifi
      await allow("pair", 300, 15); // tope general: con 8 dígitos y 15 minutos no alcanza para adivinar
      const code = typeof body.code === "string" ? body.code : "";
      const web = body.web === true;
      const token = (web ? WEB : "") + newToken();
      const [device] = /^\d{8}$/.test(code)
        ? await query<Device>(
            `with c as (update pos.pairing_codes set used_at = now() where code_hash = $1 and used_at is null and expires_at > now() returning *)
             insert into pos.devices (id, business_id, point_id, token_hash, app_version, last_seen_at, name, demo)
             select device_id, business_id, point_id, $2, $3, now(), device_name, $4 from c returning id, business_id`,
            [hmac(secret, `code:${code}`), hash(token), version(body), body.demo === true],
          )
        : [];
      if (!device) throw new Problem(400, "Ese código no sirve o ya venció. Pide uno nuevo en el panel.");
      const answer = { register: await register({ ...device, web }) };
      return web ? json(answer, 200, cookie(token, url)) : json({ token, ...answer });
    },

    "POST device/sync": async ({ request, body, url }) => {
      const device = await known(request, body);
      const saved = await saveEach(list(body.sales, MAX_SALES), "id", "Venta", (sale) => recordSale(device, sale));
      // La máquina ya revisó el PIN de quien anuló. En un navegador se anula con device/void, que lo pide.
      const savedVoids = await saveEach(device.web ? [] : list(body.voids, MAX_VOIDS), "saleId", "Anulación", (item) =>
        query("select pos.void_sale($1, $2, $3, $4)", [device.business_id, item.saleId, String(item.by ?? "").slice(0, 60), pastDate(item.at)]),
      );
      const pickups = list(body.pickups, MAX_PICKUPS).filter((p) => isId(p?.saleId));
      const savedPickups = await saveEach(pickups, "id", "Retiro", (pickup) =>
        query("select pos.pick_up($1, $2, $3, $4, true)", [device.id, pickup.id, pickup.saleId, pastDate(pickup.at)]),
      );
      // Lo anulado desde el panel también tiene que salir del cierre de la máquina.
      const voided = await query(
        `select v.sale_id "saleId", v.voided_by "by", (extract(epoch from v.voided_at) * 1000)::float8 at
         from pos.voids v join pos.sales s on s.id = v.sale_id where s.device_id = $1 and v.received_at > now() - interval '3 days'`,
        [device.id],
      );
      await later(() => receipts.issueMissing(device.business_id, url.origin, 5));
      return json({ saved, savedPickups, savedVoids, voided, register: await register(device) });
    },

    // La persona está esperando: la venta se guarda aquí mismo, sin esperar la próxima subida.
    "POST device/receipt": async ({ request, body, url }) => {
      const device = await known(request, body);
      const sale = body.sale as Body | null;
      const saleId = id(sale?.id);
      try { await recordSale(device, sale!); } catch (error) {
        if (!isBadData(error)) throw error;
        throw new Problem(400, "No se entendió la venta.", "receipt");
      }
      return json(await receipts.issue(device.business_id, saleId, url.origin));
    },

    "POST device/pin": async ({ request, body, allow }) => json(await whoIs(await known(request, body), body.pin, allow)),

    "POST device/void": async ({ request, body, allow }) => {
      const device = await known(request, body);
      const person = await whoIs(device, body.pin, allow);
      if (!person.manager) throw new Problem(403, `${person.name} no puede anular ventas. Se activa en el panel, en Equipo.`, "pin");
      const [sale] = await query<{ id: string }>("select id from pos.sales where business_id = $1 and id = $2", [device.business_id, id(body.saleId)]);
      if (!sale) throw new Problem(409, "Esa venta todavía no llega al panel. Prueba de nuevo en unos segundos.");
      await query("select pos.void_sale($1, $2, $3, now())", [device.business_id, sale.id, person.name]);
      const [done] = await query<{ by: string; at: number }>(
        `select voided_by "by", (extract(epoch from voided_at) * 1000)::float8 at from pos.voids where sale_id = $1`, [sale.id]);
      return json(done);
    },

    // Agregar productos con una foto: primero se lee y la persona revisa, después se guarda.
    "POST device/menu/read": async ({ request, body, allow }) => {
      if (!readMenu) throw new Problem(404, "No existe");
      const device = await menuManager(request, body, allow);
      await allow(`scan:${device.business_id}`, SCANS, 60);
      return json({ items: await scanMenu(query, readMenu, device.business_id, body.image) });
    },

    "POST device/menu/save": async ({ request, body, allow }) => {
      const device = await menuManager(request, body, allow);
      const done = await saveMenu(query, device.business_id, body.items);
      return json({ ...done, register: await register(device) });
    },

    // La barra pregunta antes de entregar.
    "POST device/pickup": async ({ request, body }) => {
      const device = await known(request, body);
      const [row] = await query<{ result: string; delivered_at: string | null; place: string | null; lines: unknown[] | null }>(
        `select r.*, s.number, (select json_agg(q) from (select name, sum(quantity)::int quantity from pos.sale_lines l where l.sale_id = s.id group by name order by min(line)) q) lines
         from pos.pick_up($1, $2, $3, $4, false) r left join pos.sales s on s.id = $3 and s.business_id = $5`,
        [device.id, id(body.id), id(body.saleId), pastDate(body.at), device.business_id],
      );
      return json({ result: row.result, at: row.delivered_at && new Date(row.delivered_at).getTime(), place: row.place, lines: row.lines ?? [] });
    },
  };
}
