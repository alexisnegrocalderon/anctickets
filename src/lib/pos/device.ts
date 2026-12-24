import { errorCode, json, Problem, type Body, type Query, type Route } from "./core";
import { hash, hmac, newToken, pinKey } from "./security";
import { id, isId } from "./validate";

/** Lo que habla la app de la máquina: conectarse, subir ventas y revisar retiros. */

const MAX_SALES = 50;
const MAX_PICKUPS = 200;
const MAX_VOIDS = 200;

/** Todo lo que la caja necesita para vender, en una sola consulta. */
const REGISTER = `select json_build_object(
  'business', json_build_object('id', b.id, 'name', b.name, 'initials', b.initials, 'accent', b.accent),
  'checkVouchers', b.check_vouchers, 'demo', d.demo,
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

type Device = { id: string; business_id: string };
const list = (value: unknown, max: number) => (Array.isArray(value) ? (value.slice(0, max) as (Body | null)[]) : []);

export function deviceRoutes({ query, secret }: { query: Query; secret: string }): Record<string, Route> {
  async function register(device: Device) {
    const [row] = await query<{ register: Record<string, unknown> }>(REGISTER, [device.id]);
    return { ...row.register, pinKey: pinKey(secret, device.business_id) };
  }

  const version = (body: Body) => String(body.version ?? "").slice(0, 40);

  async function known(request: Request, body: Body) {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const [device] = await query<Device>(
      "update pos.devices set last_seen_at = now(), app_version = $2 where token_hash = $1 and blocked_at is null returning id, business_id",
      [hash(token), version(body)],
    );
    if (!device) throw new Problem(401, "Esta máquina ya no está conectada", "unlinked");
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

  return {
    "POST device/pair": async ({ body, ip, allow }) => {
      await allow(`pair:${ip}`, 10, 15);
      await allow("pair", 300, 15); // tope general: con 8 dígitos y 15 minutos no alcanza para adivinar
      const code = typeof body.code === "string" ? body.code : "";
      const token = newToken();
      const [device] = /^\d{8}$/.test(code)
        ? await query<Device>(
            `with c as (update pos.pairing_codes set used_at = now() where code_hash = $1 and used_at is null and expires_at > now() returning *)
             insert into pos.devices (id, business_id, point_id, token_hash, app_version, last_seen_at, name, demo)
             select device_id, business_id, point_id, $2, $3, now(), device_name, $4 from c returning id, business_id`,
            [hmac(secret, `code:${code}`), hash(token), version(body), body.demo === true],
          )
        : [];
      if (!device) throw new Problem(400, "Ese código no sirve o ya venció. Pide uno nuevo en el panel.");
      return json({ token, register: await register(device) });
    },

    "POST device/sync": async ({ request, body }) => {
      const device = await known(request, body);
      const saved = await saveEach(list(body.sales, MAX_SALES), "id", "Venta", (sale) =>
        query("select pos.record_sale($1, $2::jsonb)", [device.id, JSON.stringify({ ...sale, createdAt: pastTime(sale.createdAt) })]),
      );
      const savedVoids = await saveEach(list(body.voids, MAX_VOIDS), "saleId", "Anulación", (item) =>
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
      return json({ saved, savedPickups, savedVoids, voided, register: await register(device) });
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
