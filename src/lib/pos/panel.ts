import { errorCode, json, Problem, type Context, type Query, type Route } from "./core";
import { saveMenu, SCANS, scanMenu, type MenuReader } from "./menu-scan";
import { RECEIPT_STATUS, type Receipts } from "./receipts";
import { hmac, newCode, pinKey } from "./security";
import type { PosData, PosReport, PosRole } from "./types";
import * as v from "./validate";

/** Lo que hace el panel de la caja. La persona llega ya identificada por la sesión de Tickets. */

export const BUSINESS_COOKIE = "tido_caja";
const CODE_MINUTES = 15;

/** La jornada va de 8:00 a 8:00: una noche no se parte en dos a medianoche. */
const ZONE = "America/Santiago";
const TODAY = `((now() at time zone '${ZONE}') - interval '8 hours')::date`;

const DATA = `select json_build_object(
  'email', $2::text, 'role', $3::text,
  'businesses', (select json_agg(json_build_object('id', x.id, 'name', x.name, 'current', x.id = b.id) order by x.name) from pos.businesses x
    where (x.owner_id = $1 and $5) or exists (select 1 from pos.members y where y.business_id = x.id and y.email = $2)),
  'canCreate', $5 and exists (select 1 from pos.producers o where o.id = $1 and o.organizer_name is not null),
  'people', case when $3 = 'owner' then coalesce((select json_agg(json_build_object('email', y.email, 'role', y.role, 'you', y.email = $2) order by y.email) from pos.members y where y.business_id = b.id), '[]') else '[]' end,
  'business', json_build_object('id', b.id, 'name', b.name, 'initials', b.initials, 'accent', b.accent, 'checkVouchers', b.check_vouchers),
  'receipts', case when $3 = 'owner' then ${RECEIPT_STATUS} end,
  'events', coalesce((select json_agg(json_build_object('id', e.id, 'name', e.name) order by e.event_date desc) from pos.events e where e.organizer_id = b.owner_id and e.status <> 'cancelled'), '[]'),
  'categories', coalesce((select json_agg(json_build_object('id', id, 'name', name) order by position, name) from pos.categories where business_id = b.id and archived_at is null), '[]'),
  'products', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'categoryId', category_id, 'price', price, 'stock', stock) order by position, name) from pos.products where business_id = b.id and archived_at is null), '[]'),
  'cashiers', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'manager', role = 'manager') order by name) from pos.cashiers where business_id = b.id and active), '[]'),
  'promos', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'kind', kind, 'value', value, 'days', days, 'from', to_char(starts, 'HH24:MI'), 'to', to_char(ends, 'HH24:MI'), 'products', product_ids, 'active', active) order by created_at) from pos.promos where business_id = b.id and archived_at is null), '[]'),
  'points', coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'eventId', p.event_id, 'event', e.name) order by p.name) from pos.points p left join pos.events e on e.id = p.event_id where p.business_id = b.id), '[]'),
  'devices', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'pointId', point_id, 'lastSeen', last_seen_at, 'version', app_version, 'demo', demo) order by name) from pos.devices where business_id = b.id and blocked_at is null and last_seen_at is not null), '[]')
) data from pos.businesses b where b.id = $4`;

const REPORT = `with r as (
    select (($2::date + time '08:00') at time zone '${ZONE}') a, (($2::date + $3::int + time '08:00') at time zone '${ZONE}') z),
  every as (select s.*, p.name point, v.voided_by, v.voided_at, v.refunded_at from pos.sales s join pos.devices d on d.id = s.device_id join pos.points p on p.id = s.point_id left join pos.voids v on v.sale_id = s.id cross join r
    where s.business_id = $1 and s.sold_at >= r.a and s.sold_at < r.z and d.demo = $4),
  s as (select * from every where voided_at is null),
  l as (select l.* from pos.sale_lines l join s on s.id = l.sale_id),
  el as (select l.* from pos.sale_lines l join every s on s.id = l.sale_id),
  k as (select k.*, p.name place from pos.pickups k join s on s.id = k.sale_id join pos.devices d on d.id = k.device_id join pos.points p on p.id = d.point_id where k.business_id = $1)
select json_build_object(
  'count', (select count(*) from s), 'subtotal', (select coalesce(sum(subtotal), 0) from s), 'cash', (select coalesce(sum(total) filter (where payment = 'CASH'), 0) from s), 'tips', (select coalesce(sum(tip), 0) from s),
  'hours', coalesce((select json_agg(h) from (select extract(hour from sold_at at time zone '${ZONE}')::int "hour", count(*)::int "count", sum(subtotal) total from s group by 1) h), '[]'),
  'products', coalesce((select json_agg(q) from (select name, sum(quantity)::int quantity, sum(quantity * unit_price::bigint) total from l group by name order by 3 desc, 1 limit 12) q), '[]'),
  'points', coalesce((select json_agg(q) from (select point "name", count(*)::int "count", sum(subtotal) total, sum(tip) tips from s group by 1 order by 3 desc) q), '[]'),
  'cashiers', coalesce((select json_agg(q) from (select cashier "name", count(*)::int "count", sum(subtotal) total, sum(tip) tips from s group by 1 order by 3 desc) q), '[]'),
  'low', coalesce((select json_agg(json_build_object('name', name, 'stock', stock) order by stock, name) from pos.products where business_id = $1 and archived_at is null and stock <= 10), '[]'),
  'voided', (select json_build_object('count', count(*), 'total', coalesce(sum(total), 0)) from every where voided_at is not null),
  'refunds', coalesce((select json_agg(q) from (select s.id, s.number, p.name point, s.total, s.payment, s.mp_reference reference, s.card_last4 "last4", (select folio from pos.receipts x where x.sale_id = s.id) folio, s.sold_at "soldAt", v.voided_at "voidedAt", v.voided_by "voidedBy"
      from pos.voids v join pos.sales s on s.id = v.sale_id join pos.points p on p.id = s.point_id join pos.devices d on d.id = s.device_id
      where v.business_id = $1 and v.refunded_at is null and d.demo = $4 order by v.voided_at desc limit 100) q), '[]'),
  'promos', coalesce((select json_agg(q) from (select promo "name", sum(quantity)::int quantity, sum(quantity * (list_price - unit_price)::bigint) discount from l where promo is not null group by 1 order by 3 desc) q), '[]'),
  'picked', (select count(*) from k where not repeated),
  'repeated', coalesce((select json_agg(q) from (select s.number, s.point, a.delivered_at "firstAt", a.place "firstPlace", b.delivered_at "secondAt", b.place "secondPlace"
      from k b join k a on a.sale_id = b.sale_id and not a.repeated join s on s.id = b.sale_id where b.repeated order by b.delivered_at desc limit 50) q), '[]'),
  'last', coalesce((select json_agg(q) from (select id, number, point, cashier, subtotal, tip, sold_at "soldAt", card_last4 "last4",
      (select k.delivered_at from k where k.sale_id = s.id and not k.repeated) "pickedAt",
      voided_at "voidedAt", voided_by "voidedBy", refunded_at "refundedAt",
      (select json_agg(x) from (select name, sum(quantity)::int quantity from el l where l.sale_id = s.id group by name order by min(line)) x) lines from every s order by sold_at desc limit $5) q), '[]')
) report`;

/** Quien inició sesión en Tickets. El correo es el que Google verificó. */
export type Person = {
  id: string;
  email: string;
  /** Tiene un plan con caja. Sin él no usa la suya, pero sí entra a donde lo invitaron. */
  paid: boolean;
};
export type Access = { business: string; role: PosRole };

const LEVEL: Record<PosRole, number> = { viewer: 0, manager: 1, owner: 2 };
const ROLE_NAMES: Record<PosRole, string> = {
  owner: "con acceso completo",
  manager: "para manejar la carta y las ventas",
  viewer: "para ver las ventas",
};
const isRole = (value: unknown): value is PosRole => typeof value === "string" && Object.hasOwn(ROLE_NAMES, value);

/** Negocio que está mirando: el pedido si todavía tiene acceso, si no el propio, si no el primero donde lo invitaron. */
export async function findAccess(query: Query, person: Person, wanted: string | null): Promise<Access | null> {
  const [row] = await query<Access>(
    `select b.id business, case when b.owner_id = $1 then 'owner' else m.role end "role"
     from pos.businesses b left join pos.members m on m.business_id = b.id and m.email = $2
     where (b.owner_id = $1 and $4) or m.email is not null
     order by b.id is not distinct from $3::uuid desc, b.owner_id = $1 desc, b.created_at limit 1`,
    [person.id, person.email, v.isId(wanted) ? wanted : null, person.paid],
  );
  return row ?? null;
}

export async function readData(query: Query, person: Person, access: Access, scanMenu: boolean): Promise<PosData> {
  const [row] = await query<{ data: Omit<PosData, "scanMenu"> }>(DATA, [person.id, person.email, access.role, access.business, person.paid]);
  return { ...row.data, scanMenu };
}

export type Invitation = { to: string; from: string; business: string; can: string; link: string };

export function panelRoutes({
  query,
  secret,
  identify,
  invite,
  readMenu,
  receipts,
}: {
  query: Query;
  secret: string;
  identify: (request: Request) => Promise<Person | null>;
  invite: ((mail: Invitation) => Promise<void>) | null;
  readMenu: MenuReader | null;
  receipts: Receipts;
}): Record<string, Route> {
  /** Solo este sitio puede mandar cambios. */
  function sameSite({ request, url }: Context) {
    if (request.method === "GET") return;
    const host = request.headers.get("host") ?? url.host;
    if (![`https://${host}`, `${url.protocol}//${host}`].includes(request.headers.get("origin") ?? "")) throw new Problem(403, "Solicitud rechazada");
  }

  const wanted = (request: Request) => request.headers.get("cookie")?.match(/(?:^|;\s*)tido_caja=([\w-]+)/)?.[1] ?? null;
  const remember = (business: string, { url }: Context) => ({
    "set-cookie": `${BUSINESS_COOKIE}=${business}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${url.protocol === "https:" ? "; Secure" : ""}`,
  });

  type Known = Context & { person: Person };
  type Inside = Known & { business: string; role: PosRole };

  const known = (work: (ctx: Known) => Promise<Response>): Route => async (ctx) => {
    sameSite(ctx);
    const person = await identify(ctx.request);
    if (!person) throw new Problem(401, "Vuelve a entrar", "signin");
    return work({ ...ctx, person });
  };

  /**
   * El negocio y el nivel salen siempre de la sesión y de la base, nunca de lo que mande el navegador.
   * viewer mira las ventas; manager además maneja carta, promociones y anulaciones; owner, todo.
   */
  const inside = (work: (ctx: Inside) => Promise<Response>, level: PosRole = "owner") =>
    known(async (ctx) => {
      const access = await findAccess(query, ctx.person, wanted(ctx.request));
      if (!access) throw new Problem(403, "Todavía no tienes una caja. Recarga la página.", "empty");
      if (LEVEL[access.role] < LEVEL[level]) throw new Problem(403, "Tu acceso no permite hacer esto");
      return work({ ...ctx, ...access });
    });

  const dataFor = (person: Person, access: Access) => readData(query, person, access, readMenu !== null);
  const data = ({ person, business, role }: Inside) => dataFor(person, { business, role });

  /** Guarda y devuelve todo de nuevo: la pantalla siempre muestra lo que quedó en la base. */
  const change = (work: (ctx: Inside) => Promise<unknown[] | void>, level?: PosRole) =>
    inside(async (ctx) => {
      const rows = await work(ctx);
      if (rows && rows.length === 0) throw new Problem(404, "Eso ya no existe. Recarga la página.");
      return json(await data(ctx));
    }, level);
  const manage = (work: (ctx: Inside) => Promise<unknown[] | void>) => change(work, "manager");

  const onDuplicate = async <T>(work: () => Promise<T>, message: string) => {
    try {
      return await work();
    } catch (error) {
      if (errorCode(error) === "23505") throw new Problem(409, message);
      throw error;
    }
  };

  return {
    "GET caja/data": inside(async (ctx) => json(await data(ctx)), "viewer"),

    "GET caja/sales": inside(async ({ url, business }) => {
      const asked = url.searchParams.get("day");
      if (asked && !(/^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)))) throw new Problem(400, "Revisa la fecha");
      const days = url.searchParams.get("days") === "7" ? 7 : 1;
      const [{ today, hasdemo }] = await query<{ today: string; hasdemo: boolean }>(
        `select ${TODAY}::text today, exists (select 1 from pos.sales s join pos.devices d on d.id = s.device_id where s.business_id = $1 and d.demo) hasdemo`,
        [business],
      );
      const day = asked ?? today;
      const [{ report }] = await query<{ report: PosReport }>(REPORT, [
        business, day, days, url.searchParams.get("demo") === "1", url.searchParams.get("all") === "1" ? 500 : 25,
      ]);
      return json({ ...report, day, days, today, hasDemo: hasdemo });
    }, "viewer"),

    /** Crea la caja de la productora (o un negocio más). Nace con un punto de venta para poder conectar una máquina altiro. */
    "POST caja/business/new": known(async (ctx) => {
      const { body, person } = ctx;
      if (!person.paid) throw new Problem(403, "La caja es parte de los planes pagados", "plan");
      const [producer] = await query<{ name: string | null; mine: number }>(
        `select p.organizer_name "name", (select count(*)::int from pos.businesses b where b.owner_id = p.id) mine from pos.producers p where p.id = $1`, [person.id]);
      if (!producer?.name) throw new Problem(403, "Primero completa el nombre de tu productora en Cuenta");
      if (producer.mine >= 20) throw new Problem(409, "Llegaste al máximo de negocios");
      const name = body.name == null ? producer.name.trim().replace(/\s+/g, " ").slice(0, 60) : v.text(body.name, "el nombre", 60);
      const initials = name.split(" ").slice(0, 2).map((w) => w[0].toUpperCase()).join("");
      const [row] = await query<{ id: string }>(
        `with b as (insert into pos.businesses (owner_id, name, initials) values ($1, $2, $3) returning id),
         p as (insert into pos.points (business_id, name) select id, 'Barra 1' from b)
         select id from b`, [person.id, name, initials]);
      return json(await dataFor(person, { business: row.id, role: "owner" }), 200, remember(row.id, ctx));
    }),

    "POST caja/switch": known(async (ctx) => {
      const target = v.id(ctx.body.id);
      const access = await findAccess(query, ctx.person, target);
      if (access?.business !== target) throw new Problem(404, "No tienes acceso a ese negocio");
      return json(await dataFor(ctx.person, access), 200, remember(target, ctx));
    }),

    "POST caja/business": change(({ body, business }) => {
      const accent = String(body.accent ?? "");
      if (!/^#[0-9a-f]{6}$/i.test(accent)) throw new Problem(400, "Revisa el color");
      return query("update pos.businesses set name = $2, initials = $3, accent = $4, check_vouchers = $5 where id = $1 returning id",
        [business, v.text(body.name, "el nombre", 60), v.text(body.initials, "las iniciales", 3).toUpperCase(), accent, body.checkVouchers === true]);
    }),

    "POST caja/receipts": change(async ({ body, business, allow }) => {
      const mode = body.mode;
      if (mode !== "none" && mode !== "cash" && mode !== "all") throw new Problem(400, "Elige qué ventas llevan boleta");
      await allow(`receipts:${business}`, 20, 60);
      await receipts.configure(business, mode, body.key ? v.text(body.key, "la llave", 200) : null);
    }),

    "POST caja/receipts/issue": change(async ({ business, url, allow }) => {
      await allow(`receipts-issue:${business}`, 30, 10);
      await receipts.issueMissing(business, url.origin, 10, true);
    }),

    // El acceso queda dado al guardar. El correo solo avisa: si no llega, la persona entra igual con su cuenta de Google.
    "POST caja/people/invite": inside(async (ctx) => {
      const { body, person, business, allow, request } = ctx;
      await allow(`invite:${business}`, 30, 60);
      const address = v.email(body.email);
      const role = body.role;
      if (!isRole(role)) throw new Problem(400, "Elige qué podrá hacer");
      if (address === person.email) throw new Problem(409, "Ese correo es el tuyo");
      const [row] = await query<{ name: string }>(
        `with i as (insert into pos.members (business_id, email, role) values ($1, $2, $3) on conflict do nothing returning business_id)
         select b.name from pos.businesses b join i on i.business_id = b.id`, [business, address, role]);
      if (!row) throw new Problem(409, "Esa persona ya tiene acceso");
      const link = `${request.headers.get("origin")}/dashboard/caja`;
      const sent = invite
        ? await invite({ to: address, from: person.email, business: row.name, can: ROLE_NAMES[role], link }).then(
            () => true,
            (error: unknown) => {
              console.error("No se envió la invitación:", error instanceof Error ? error.message : "");
              return false;
            },
          )
        : false;
      return json({ ...(await data(ctx)), link, sent });
    }),

    "POST caja/people/role": change(({ body, business }) => {
      if (!isRole(body.role)) throw new Problem(400, "Elige qué podrá hacer");
      return query("update pos.members set role = $3 where business_id = $1 and email = $2 returning email", [business, v.email(body.email), body.role]);
    }),

    "POST caja/people/remove": change(({ body, business }) =>
      query("delete from pos.members where business_id = $1 and email = $2 returning email", [business, v.email(body.email)])),

    "POST caja/category": manage(({ body, business }) => {
      const name = v.text(body.name, "el nombre", 20);
      return body.id
        ? query("update pos.categories set name = $3 where business_id = $1 and id = $2 returning id", [business, v.id(body.id), name])
        : query("insert into pos.categories (business_id, name, position) select $1, $2, coalesce(max(position), 0) + 1 from pos.categories where business_id = $1 returning id", [business, name]);
    }),

    "POST caja/category/remove": manage(async ({ body, business }) => {
      const rows = await query(
        `update pos.categories c set archived_at = now() where business_id = $1 and id = $2
           and not exists (select 1 from pos.products p where p.category_id = c.id and p.archived_at is null) returning id`, [business, v.id(body.id)]);
      if (!rows.length) throw new Problem(409, "Primero saca o cambia de categoría sus productos");
    }),

    "POST caja/product": manage(async ({ body, business }) => {
      // Puede estar bajo cero por ventas sin internet: dejarlo como estaba es válido, escribir uno negativo no.
      const stock = v.optionalStock(body.stock, body.stock === body.stockWas ? -1_000_000 : 0);
      const fields = [business, v.id(body.categoryId), v.text(body.name, "el nombre"), v.pesos(body.price), v.optionalId(body.id), stock];
      // La categoría se busca dentro del negocio. Al cambiar de categoría el producto pasa al final.
      const last = "(select coalesce(max(position), 0) + 1 from pos.products where category_id = c.id)";
      // Se aplica la diferencia con lo que se veía en pantalla: así no se pierden las ventas ocurridas mientras se editaba.
      return body.id
        ? query(`update pos.products p set category_id = c.id, name = $3, price = $4, position = case when p.category_id = c.id then p.position else ${last} end,
                   stock = case when $6::int is null or $7::int is null or p.stock is null then $6::int else p.stock + $6::int - $7::int end
                 from pos.categories c where c.business_id = $1 and c.id = $2 and c.archived_at is null and p.business_id = $1 and p.id = $5 returning p.id`,
          [...fields, v.optionalStock(body.stockWas, -1_000_000)])
        : query(`insert into pos.products (business_id, category_id, name, price, stock, position)
                 select $1, c.id, $3, $4, $6::int, ${last} from pos.categories c where c.business_id = $1 and c.id = $2 and c.archived_at is null and $5::uuid is null returning id`, fields);
    }),

    "POST caja/product/remove": manage(({ body, business }) =>
      query("update pos.products set archived_at = now() where business_id = $1 and id = $2 returning id", [business, v.id(body.id)])),

    // Agregar productos con una foto: primero se lee y la persona revisa, después se guarda.
    "POST caja/menu/read": inside(async ({ body, business, allow }) => {
      if (!readMenu) throw new Problem(404, "No existe");
      await allow(`scan:${business}`, SCANS, 60);
      return json({ items: await scanMenu(query, readMenu, business, body.image) });
    }, "manager"),

    "POST caja/menu/save": manage(async ({ body, business }) => { await saveMenu(query, business, body.items); }),

    "POST caja/order": manage(({ body, business }) => {
      const table = body.kind === "categories" ? "pos.categories" : body.kind === "products" ? "pos.products" : null;
      if (!table || !Array.isArray(body.ids) || !body.ids.length || body.ids.length > 500) throw new Problem(400, "No se pudo ordenar");
      return query(`update ${table} t set position = o.n from unnest($2::uuid[]) with ordinality o(id, n) where t.id = o.id and t.business_id = $1 returning t.id`,
        [business, body.ids.map(v.id)]);
    }),

    "POST caja/cashier": change(({ body, business }) => {
      const name = v.text(body.name, "el nombre", 30);
      const role = body.manager === true ? "manager" : "cashier"; // quien puede anular ventas
      const pin = body.id && !body.pin ? null : hmac(pinKey(secret, business), v.pin(body.pin));
      return onDuplicate(
        () => body.id
          ? query("update pos.cashiers set name = $3, pin_hash = coalesce($4, pin_hash), role = $5 where business_id = $1 and id = $2 and active returning id", [business, v.id(body.id), name, pin, role])
          : query("insert into pos.cashiers (business_id, name, pin_hash, role) values ($1, $2, $3, $4) returning id", [business, name, pin, role]),
        "Ese PIN ya lo usa otra persona. Elige otro.",
      );
    }),

    // Se libera el PIN para que lo pueda usar otra persona.
    "POST caja/cashier/remove": change(({ body, business }) =>
      query("update pos.cashiers set active = false, pin_hash = 'baja:' || id where business_id = $1 and id = $2 returning id", [business, v.id(body.id)])),

    "POST caja/sale/void": manage(async ({ body, business }) => {
      const [sale] = await query<{ id: string }>("select id from pos.sales where business_id = $1 and id = $2", [business, v.id(body.id)]);
      return sale ? query("select pos.void_sale($1, $2, $3, now())", [business, sale.id, "Panel"]) : [];
    }),

    "POST caja/sale/refunded": manage(({ body, business }) =>
      query("update pos.voids set refunded_at = now() where business_id = $1 and sale_id = $2 and refunded_at is null returning sale_id", [business, v.id(body.id)])),

    "POST caja/promo": manage(async ({ body, business }) => {
      const kind = body.kind === "percent" || body.kind === "price" ? body.kind : "two_for_one";
      const value = kind === "price" ? v.pesos(body.value) : kind === "percent" ? v.percent(body.value) : 0;
      const [from, to] = [v.clock(body.from, "cuándo empieza"), v.clock(body.to, "cuándo termina")];
      if (from === to) throw new Problem(400, "La hora de término tiene que ser distinta a la de inicio");
      const days = [...new Set<unknown>(Array.isArray(body.days) ? body.days : [])].filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7).sort();
      if (!days.length) throw new Problem(400, "Elige al menos un día");
      const products = [...new Set(Array.isArray(body.products) ? body.products.map(v.id) : [])];
      if (!products.length || products.length > 500) throw new Problem(400, "Elige al menos un producto");
      const fields = [business, v.text(body.name, "el nombre", 24), kind, value, days, from, to, products, body.active !== false];
      // Solo entran productos de este negocio.
      const mine = "(select array_agg(id) from pos.products where business_id = $1 and id = any($8::uuid[]) and archived_at is null)";
      return body.id
        ? query(`update pos.promos set name = $2, kind = $3, value = $4, days = $5::int[], starts = $6::time, ends = $7::time, product_ids = ${mine}, active = $9
                 where business_id = $1 and id = $10 and archived_at is null and ${mine} is not null returning id`, [...fields, v.id(body.id)])
        : query(`insert into pos.promos (business_id, name, kind, value, days, starts, ends, product_ids, active)
                 select $1, $2, $3, $4, $5::int[], $6::time, $7::time, ${mine}, $9 where ${mine} is not null returning id`, fields);
    }),

    "POST caja/promo/remove": manage(({ body, business }) =>
      query("update pos.promos set archived_at = now() where business_id = $1 and id = $2 and archived_at is null returning id", [business, v.id(body.id)])),

    // El evento tiene que ser de la misma productora: así las ventas de la barra quedan junto a sus entradas.
    "POST caja/point": change(async ({ body, business }) => {
      const name = v.text(body.name, "el nombre", 40);
      const event = v.optionalId(body.eventId);
      if (event) {
        const [mine] = await query("select 1 from pos.events e join pos.businesses b on b.owner_id = e.organizer_id where b.id = $1 and e.id = $2", [business, event]);
        if (!mine) throw new Problem(404, "Ese evento ya no existe. Recarga la página.");
      }
      return body.id
        ? query("update pos.points set name = $2, event_id = $3 where business_id = $1 and id = $4 returning id", [business, name, event, v.id(body.id)])
        : query("insert into pos.points (business_id, name, event_id) values ($1, $2, $3) returning id", [business, name, event]);
    }),

    "POST caja/device": change(({ body, business }) =>
      query("update pos.devices d set name = $3, point_id = p.id from pos.points p where p.business_id = $1 and p.id = $4 and d.business_id = $1 and d.id = $2 returning d.id",
        [business, v.id(body.id), v.text(body.name, "el nombre", 40), v.id(body.pointId)])),

    "POST caja/device/remove": change(({ body, business }) =>
      query("update pos.devices set blocked_at = now() where business_id = $1 and id = $2 and blocked_at is null returning id", [business, v.id(body.id)])),

    "POST caja/device/code": inside(async ({ body, business, allow }) => {
      await allow(`code:${business}`, 30, 15);
      const code = newCode();
      const [row] = await query<{ device_id: string }>(
        `insert into pos.pairing_codes (code_hash, business_id, point_id, device_name, expires_at)
         select $1, business_id, id, $4, now() + make_interval(mins => $5) from pos.points where business_id = $2 and id = $3 returning device_id`,
        [hmac(secret, `code:${code}`), business, v.id(body.pointId), v.text(body.name, "el nombre", 40), CODE_MINUTES]);
      if (!row) throw new Problem(404, "Ese punto de venta ya no existe");
      return json({ code, deviceId: row.device_id, seconds: CODE_MINUTES * 60 });
    }),
  };
}
