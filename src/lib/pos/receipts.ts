import { Problem, type Query } from "./core";
import { newToken, open, seal } from "./security";

/**
 * Boletas electrónicas, emitidas en OpenFactura (de Haulmer) con la llave de cada negocio.
 *
 * Reglas: una venta nunca lleva dos boletas, y la propina no va en la boleta porque no es una venta. La persona puede no quererla
 * en papel, pero igual se emite y se le entrega en un QR (Res. Ex. SII 53 de 2025). El timbre impreso es opcional desde 2026 (Res. 207 de 2025).
 */

export type Company = { rut: string; name: string; activity: string; address: string; city: string; branch: string; resolution: string };
export type Draft = { date: string; total: number; net: number; tax: number; lines: { name: string; price: number; quantity: number }[] };
export type Issued = { folio: number; token: string; resolution: string };
/** [unsure]: no hubo una respuesta clara, así que pudo haberse emitido. */
export class IssueError extends Error {
  constructor(message: string, readonly unsure: boolean) { super(message); }
}
export type Issuer = {
  company(key: string): Promise<Company>;
  /** Con el mismo [id] no emite dos veces dentro de un día: devuelve la que ya existe. */
  issue(key: string, id: string, company: Company, draft: Draft): Promise<Issued>;
};

const TIMEOUT = 12_000;
/** OpenFactura olvida los envíos a las 24 horas. Después de eso, uno dudoso no se repite solo. */
const REMEMBERS = "23 hours";
const NOBODY = "66666666-6"; // el RUT que usa el SII para una venta sin identificar a quien compra

type Resolution = { fecha: string; numero: number | string };
const written = (r?: Resolution) => (r?.fecha ? `${r.numero} de ${r.fecha.slice(0, 10).split("-").reverse().join("-")}` : "");
type Doc = { TOKEN?: string; FOLIO?: number; RESOLUCION?: Resolution; error?: { message?: string; code?: string; details?: { field: string; issue: string }[] } };

export function openFactura(base = "https://api.haulmer.com"): Issuer {
  async function call<T>(key: string, path: string, body?: object, headers: Record<string, string> = {}): Promise<{ status: number; data: T | null }> {
    let res: Response;
    try {
      res = await fetch(`${base}/v2/dte/${path}`, {
        method: body ? "POST" : "GET", headers: { apikey: key, "content-type": "application/json", ...headers },
        body: body && JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT),
      });
      return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
    } catch {
      throw new IssueError("OpenFactura no respondió.", true);
    }
  }

  return {
    async company(key) {
      const { status, data } = await call<Record<string, string> & { resolucion?: Resolution }>(key, "organization");
      if (status === 401 || status === 403) throw new IssueError("OpenFactura no aceptó esa llave. Cópiala de nuevo.", false);
      if (status !== 200 || !data?.rut) throw new IssueError("OpenFactura no respondió. Prueba de nuevo.", false);
      return { rut: data.rut, name: data.razonSocial, activity: data.glosaDescriptiva ?? "", address: data.direccion ?? "", city: data.comuna ?? "", branch: data.cdgSIISucur ?? "", resolution: written(data.resolucion) };
    },

    async issue(key, id, company, draft) {
      const { status, data } = await call<Doc>(key, "document", {
        response: ["FOLIO", "RESOLUCION"],
        dte: {
          Encabezado: {
            IdDoc: { TipoDTE: 39, Folio: 0, FchEmis: draft.date, IndServicio: 3 },
            Emisor: { RUTEmisor: company.rut, RznSocEmisor: company.name, GiroEmisor: company.activity.slice(0, 80), CdgSIISucur: company.branch, DirOrigen: company.address.slice(0, 70), CmnaOrigen: company.city.slice(0, 20) },
            Receptor: { RUTRecep: NOBODY },
            Totales: { MntNeto: draft.net, IVA: draft.tax, MntTotal: draft.total, TotalPeriodo: draft.total, VlrPagar: draft.total },
          },
          Detalle: draft.lines.map((l, i) => ({ NroLinDet: i + 1, NmbItem: l.name.slice(0, 80), QtyItem: l.quantity, PrcItem: l.price, MontoItem: l.price * l.quantity })),
        },
      }, { "Idempotency-Key": id });
      if (status === 200 && data?.TOKEN && data.FOLIO) {
        return { folio: Number(data.FOLIO), token: data.TOKEN, resolution: written(data.RESOLUCION) || company.resolution };
      }
      if (data?.error?.code === "OF-06") {
        // Ya se había emitido y la respuesta se perdió en el camino.
        const token = data.error.details?.find((d) => d.field === "token")?.issue;
        const doc = token ? await call<{ json?: { Encabezado?: { IdDoc?: { Folio?: string } } } }>(key, `document/${token}/json`) : null;
        const folio = Number(doc?.data?.json?.Encabezado?.IdDoc?.Folio);
        if (token && folio) return { folio, token, resolution: company.resolution };
        throw new IssueError("OpenFactura no respondió.", true);
      }
      if (status === 401 || status === 403) throw new IssueError("OpenFactura no aceptó la llave. Revísala en Ajustes.", false);
      if (status === 429) throw new IssueError("OpenFactura está recibiendo muchas boletas.", false);
      const detail = data?.error?.message;
      if (status >= 400 && status < 500 && detail) throw new IssueError(`OpenFactura no la aceptó: ${detail.slice(0, 120)}.`, false);
      throw new IssueError("OpenFactura no respondió.", true);
    },
  };
}

/** 76795561-8 → 76.795.561-8 */
const rut = (value: string) => value.replace(/\B(?=(\d{3})+-)/g, ".");
/** El IVA ya viene dentro del precio. */
export const netOf = (total: number) => Math.round(total / 1.19);

/** Lo que imprime la máquina. */
export type Paper = { folio: number; url: string; rut: string; name: string; activity: string; address: string; date: string; net: number; tax: number; resolution: string };

/** Lo que muestra la página de la boleta. */
export type View = Omit<Paper, "url"> & { time: string; tip: number; lines: Draft["lines"]; sample?: boolean };

export type Receipts = ReturnType<typeof createReceipts>;

/** Ventas que llevan boleta y no la tienen. `s` es la venta, `d` su máquina, `c` los ajustes, `r` su boleta. */
const MISSING = `pos.sales s join pos.devices d on d.id = s.device_id join pos.receipt_settings c on c.business_id = s.business_id left join pos.receipts r on r.sale_id = s.id
  where s.business_id = $1 and r.folio is null and not d.demo and s.subtotal > 0 and s.sold_at >= case when s.payment = 'CASH' then c.cash_since else c.card_since end
    and not exists (select 1 from pos.voids v where v.sale_id = s.id)`;
/** Un envío sin respuesta hace más de un día no se repite: podría salir dos veces. */
const DOUBTFUL = `coalesce(r.unsure and r.first_at < now() - interval '${REMEMBERS}', false)`;

export function createReceipts({ query, secret, issuer }: { query: Query; secret: string; issuer: Issuer }) {
  type Settings = { api_key: string | null; company: Company | null };
  const settingsOf = async (business: string): Promise<{ key: string; company: Company } | null> => {
    const [row] = await query<Settings>("select api_key, company from pos.receipt_settings where business_id = $1", [business]);
    return row?.api_key && row.company ? { key: open(secret, row.api_key), company: row.company } : null;
  };
  const saved = async (sale: string, origin: string): Promise<Paper | null> => {
    const [row] = await query<{ data: Omit<Paper, "url">; code: string }>("select data, code from pos.receipts where sale_id = $1 and folio is not null", [sale]);
    return row ? { ...row.data, url: `${origin}/boleta/${row.code}` } : null;
  };

  /** Emite la boleta de una venta que ya está guardada, o devuelve la que ya tiene. */
  async function issue(business: string, saleId: string, origin: string): Promise<Paper> {
    const before = await saved(saleId, origin);
    if (before) return before;
    const [sale] = await query<{ subtotal: number; demo: boolean; voided: boolean; wanted: boolean; day: string; lines: Draft["lines"] }>(
      `select s.subtotal, d.demo, exists (select 1 from pos.voids v where v.sale_id = s.id) voided,
         coalesce(case when s.payment = 'CASH' then c.cash_since else c.card_since end is not null, false) wanted,
         to_char(s.sold_at at time zone 'America/Santiago', 'YYYY-MM-DD') "day",
         (select json_agg(json_build_object('name', l.name, 'price', l.unit_price, 'quantity', l.quantity) order by l.line) from pos.sale_lines l where l.sale_id = s.id and l.unit_price > 0) lines
       from pos.sales s join pos.devices d on d.id = s.device_id left join pos.receipt_settings c on c.business_id = s.business_id
       where s.business_id = $1 and s.id = $2`, [business, saleId]);
    if (!sale) throw new Problem(404, "La venta todavía no llega al panel.", "receipt");
    if (sale.demo || !sale.wanted || sale.subtotal <= 0) throw new Problem(409, "Esta venta no lleva boleta.", "receipt");
    if (sale.voided) throw new Problem(409, "Esta venta fue anulada.", "receipt");
    const settings = await settingsOf(business);
    if (!settings) throw new Problem(409, "Falta conectar OpenFactura en el panel.", "receipt");

    // Una persona a la vez: si la máquina y el panel la piden juntos, uno espera.
    const [claim] = await query<{ code: string }>(
      `insert into pos.receipts as r (sale_id, business_id, code, claimed_at, tried_at) values ($1, $2, $3, now(), now())
       on conflict (sale_id) do update set claimed_at = now(), tried_at = now(), attempts = r.attempts + 1,
         first_at = case when r.unsure then r.first_at else now() end, unsure = true
       where r.folio is null and not ${DOUBTFUL} and (r.claimed_at is null or r.claimed_at < now() - interval '40 seconds')
       returning code`, [saleId, business, newToken().slice(0, 22)]);
    if (!claim) {
      const done = await saved(saleId, origin);
      if (done) return done;
      throw new Problem(409, "La boleta se está emitiendo.", "receipt");
    }

    const net = netOf(sale.subtotal);
    const draft: Draft = { date: sale.day, total: sale.subtotal, net, tax: sale.subtotal - net, lines: sale.lines };
    try {
      const { company } = settings;
      const done = await issuer.issue(settings.key, saleId, company, draft);
      const data: Omit<Paper, "url"> = {
        folio: done.folio, rut: rut(company.rut), name: company.name, activity: company.activity, address: [company.address, company.city].filter(Boolean).join(", "),
        date: sale.day.split("-").reverse().join("-"), net, tax: draft.tax, resolution: done.resolution,
      };
      await query("update pos.receipts set folio = $2, token = $3, data = $4::jsonb, issued_at = now(), claimed_at = null, unsure = false, problem = null where sale_id = $1",
        [saleId, done.folio, done.token, JSON.stringify(data)]);
      return { ...data, url: `${origin}/boleta/${claim.code}` };
    } catch (error) {
      if (!(error instanceof IssueError)) throw error;
      await query("update pos.receipts set claimed_at = null, unsure = $2, problem = $3 where sale_id = $1", [saleId, error.unsure, error.message]);
      throw new Problem(502, error.message, "receipt");
    }
  }

  return {
    issue,

    /** Emite las que faltan, por ejemplo las del efectivo vendido sin internet. Sola, espera cada vez más entre intentos; con [now], va de inmediato. */
    async issueMissing(business: string, origin: string, max: number, now = false) {
      const rows = await query<{ id: string }>(
        `select s.id from ${MISSING} and not ${DOUBTFUL}
           and ($2 or (s.received_at < now() - interval '2 minutes' and (r.tried_at is null or r.tried_at < now() - make_interval(mins => least(r.attempts, 30)))))
         order by coalesce(r.attempts, 0), s.sold_at limit $3`, [business, now, max]);
      let done = 0;
      for (const { id } of rows) {
        try { await issue(business, id, origin); done++; } catch (error) {
          if (!(error instanceof Problem)) throw error;
          break; // si una falla, lo más probable es que fallen todas
        }
      }
      return done;
    },

    /** Conecta la llave del negocio, o cambia qué ventas llevan boleta. Con "none" se desconecta y la llave se borra. */
    async configure(business: string, mode: "none" | "cash" | "all", key: string | null) {
      if (mode === "none") {
        await query("update pos.receipt_settings set api_key = null, company = null, cash_since = null, card_since = null where business_id = $1", [business]);
        return;
      }
      let company: Company | null = null;
      if (key) {
        try { company = await issuer.company(key); } catch (error) {
          if (error instanceof IssueError) throw new Problem(400, error.message);
          throw error;
        }
      } else if (!(await settingsOf(business))) throw new Problem(400, "Falta la llave de OpenFactura");
      await query(
        `insert into pos.receipt_settings as c (business_id, api_key, company, cash_since, card_since) values ($1, $2, $3::jsonb, now(), case when $4 then now() end)
         on conflict (business_id) do update set api_key = coalesce($2, c.api_key), company = coalesce($3::jsonb, c.company),
           cash_since = coalesce(c.cash_since, now()), card_since = case when $4 then coalesce(c.card_since, now()) end`,
        [business, key && seal(secret, key), company && JSON.stringify(company), mode === "all"]);
    },

    /** La boleta que se abre con el QR. Se arma con lo guardado: sigue ahí aunque OpenFactura no responda o el negocio se desconecte. */
    async view(code: string): Promise<View | null> {
      const [row] = await query<{ data: Omit<Paper, "url">; time: string; tip: number; lines: Draft["lines"] }>(
        `select r.data, to_char(s.sold_at at time zone 'America/Santiago', 'HH24:MI') "time", s.tip,
           (select json_agg(json_build_object('name', l.name, 'price', l.unit_price, 'quantity', l.quantity) order by l.line) from pos.sale_lines l where l.sale_id = s.id and l.unit_price > 0) lines
         from pos.receipts r join pos.sales s on s.id = r.sale_id where r.code = $1 and r.folio is not null`, [code]);
      return row ? { ...row.data, time: row.time, tip: row.tip, lines: row.lines } : null;
    },
  };
}

/** Para el panel: a nombre de quién, qué ventas, y cuántas faltan. `b` es el negocio. */
export const RECEIPT_STATUS = `(select json_build_object('mode', case when c.card_since is not null then 'all' when c.cash_since is not null then 'cash' else 'none' end,
  'company', c.company->>'name', 'rut', c.company->>'rut', 'missing', (select count(*)::int from ${MISSING.replace("$1", "b.id")}),
  'problem', (select r.problem from pos.receipts r where r.business_id = b.id and r.folio is null and r.problem is not null order by r.first_at desc limit 1))
  from pos.receipt_settings c where c.business_id = b.id)`;
