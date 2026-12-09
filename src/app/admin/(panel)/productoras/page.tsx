import { serverClock } from "@/lib/tiers";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getLastSignIns, getOrganizerRows } from "@/lib/admin-data";
import {
  filterOrganizers,
  ORGANIZER_FILTERS,
  ORGANIZER_ORDERS,
  parseOrganizerQuery,
  sortOrganizers,
  type OrganizerFilter,
  type OrganizerOrder,
} from "@/lib/admin-stats";
import { clp, fechaChile, haceCuanto, int } from "@/lib/admin-format";
import type { AdminOrganizerRow } from "@/lib/database.types";
import { Badge } from "@/components/dashboard/ui";
import FlashNotice from "@/components/admin/flash-notice";

export const dynamic = "force-dynamic";

const LIMIT = 200;

function href(q: string, f: OrganizerFilter, o: OrganizerOrder) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (f !== "all") p.set("f", f);
  if (o !== "sales") p.set("o", o);
  const s = p.toString();
  return s ? `/admin/productoras?${s}` : "/admin/productoras";
}

function Chip({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={to}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition ${
        active ? "anc-fab anc-on-dark border-transparent text-white" : "lg border-transparent text-white"
      }`}
    >
      {children}
    </Link>
  );
}

function Badges({ o }: { o: AdminOrganizerRow }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge tone={o.mp_connected ? "success" : "neutral"}>{o.mp_connected ? "MP conectada" : "Sin MP"}</Badge>
      {o.suspended_at ? <Badge tone="danger">Suspendida</Badge> : null}
    </div>
  );
}

export default async function AdminOrganizersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    f?: string | string[];
    o?: string | string[];
    borrada?: string | string[];
    archivos?: string | string[];
    buscar?: string | string[];
  }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const { q, filter, order } = parseOrganizerQuery(sp);
  const deletedName = (Array.isArray(sp.borrada) ? sp.borrada[0] : sp.borrada)?.trim().slice(0, 80) || null;
  const filesPending = (Array.isArray(sp.archivos) ? sp.archivos[0] : sp.archivos) === "pendiente";
  // El botón Buscar de la barra inferior llega con ?buscar=1: el cursor va directo al buscador.
  const focusSearch = (Array.isArray(sp.buscar) ? sp.buscar[0] : sp.buscar) === "1";
  const [orgs, signIns] = await Promise.all([getOrganizerRows(), getLastSignIns()]);
  const now = serverClock();

  const all = orgs.data;
  const rows = sortOrganizers(filterOrganizers(all, q, filter), order);
  const shown = rows.slice(0, LIMIT);
  const access = (id: string) => {
    const iso = signIns.get(id);
    return iso ? haceCuanto(iso, now) : "—";
  };

  return (
    <div>
      {deletedName ? (
        <FlashNotice
          message={`Productora «${deletedName}» eliminada con su cuenta de acceso.`}
          detail={filesPending ? "No se pudieron borrar todas sus imágenes de Storage; quedaron archivos por limpiar a mano." : undefined}
          cleanPath="/admin/productoras"
        />
      ) : null}
      <h2 className="text-3xl uppercase leading-none text-white">Productoras</h2>
      <p className="mt-1.5 text-sm text-[var(--anc-muted-text)]">
        {int(rows.length)} de {int(all.length)} {all.length === 1 ? "productora" : "productoras"}. Ventas = lo que recibe la
        productora; comisión = lo que le queda a ANC.
      </p>

      {orgs.error ? (
        <p role="alert" className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {orgs.error} Revisa que la migración 0010 esté aplicada.
        </p>
      ) : null}

      <form action="/admin/productoras" method="get" role="search" className="mt-5 flex gap-2">
        {filter !== "all" ? <input type="hidden" name="f" value={filter} /> : null}
        {order !== "sales" ? <input type="hidden" name="o" value={order} /> : null}
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={80}
          placeholder="Buscar por nombre o correo"
          autoFocus={focusSearch}
          aria-label="Buscar por nombre o correo"
          autoComplete="off"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-transparent px-3.5 py-2 text-base text-white placeholder:text-neutral-500 transition focus:border-[var(--anc-accent)] focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          className="min-h-11 shrink-0 rounded-full border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[var(--anc-accent-light)] hover:text-[var(--anc-accent-light)]"
        >
          Buscar
        </button>
      </form>

      <div className="-mx-4 mt-3 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex gap-2" role="group" aria-label="Filtrar por estado">
          {ORGANIZER_FILTERS.map((f) => (
            <Chip key={f.value} to={href(q, f.value, order)} active={filter === f.value}>
              {f.label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="-mx-4 mt-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-2" role="group" aria-label="Ordenar">
          <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[var(--anc-muted-text)]">Orden</span>
          {ORGANIZER_ORDERS.map((o) => (
            <Chip key={o.value} to={href(q, filter, o.value)} active={order === o.value}>
              {o.label}
            </Chip>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-6 text-center text-sm text-[var(--anc-muted-text)]">
          {all.length === 0 ? "Aún no hay productoras." : "Ninguna productora coincide con la búsqueda."}
        </p>
      ) : (
        <>
          {/* Celular: filas compactas de vidrio (nombre, estado y ventas a la vista) */}
          <ul className="mt-4 flex flex-col gap-2 md:hidden">
            {shown.map((o) => {
              const label = o.organizer_name ?? "Sin nombre";
              return (
                <li key={o.id}>
                  <Link href={`/admin/productoras/${o.id}`} className="lg flex items-center gap-3 rounded-[20px] p-3 transition active:scale-[.99]">
                    <span
                      aria-hidden="true"
                      className={`anc-on-dark grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-[15px] font-extrabold text-white ${
                        o.suspended_at ? "bg-[#636366]" : o.mp_connected ? "anc-fab" : "bg-[#8e8e93]"
                      }`}
                    >
                      {label.trim().charAt(0).toUpperCase() || "?"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-bold text-white">{label}</span>
                      <span className="mt-1 flex min-w-0 items-center gap-1.5">
                        <Badges o={o} />
                      </span>
                      <span className="mt-1 block truncate text-[11.5px] text-[var(--anc-muted-text)]">
                        {int(o.eventos_total)} {o.eventos_total === 1 ? "evento" : "eventos"} · {access(o.id)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[14px] font-bold text-white">{clp(o.venta_base)}</span>
                      <span className="block text-[11px] text-[var(--anc-muted-text)]">com. {clp(o.comision_anc)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {/* Escritorio: tabla */}
          <div className="mt-5 hidden overflow-hidden rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] md:block">
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">Productoras</caption>
              <thead className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[.14em] text-[var(--anc-muted-text)]">
                <tr>
                  <th scope="col" className="w-[34%] px-4 py-3 font-bold">Productora</th>
                  <th scope="col" className="w-[17%] px-3 py-3 font-bold">Estado</th>
                  <th scope="col" className="w-[9%] px-3 py-3 text-right font-bold">Eventos</th>
                  <th scope="col" className="w-[13%] px-3 py-3 text-right font-bold">Ventas</th>
                  <th scope="col" className="w-[13%] px-3 py-3 text-right font-bold">Comisión ANC</th>
                  <th scope="col" className="w-[14%] px-4 py-3 text-right font-bold">Último acceso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {shown.map((o) => (
                  <tr key={o.id} className="transition hover:bg-white/[.03]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/productoras/${o.id}`} className="block min-h-11 py-0.5">
                        <span className="block break-words font-semibold text-white">{o.organizer_name ?? "Sin nombre"}</span>
                        <span className="block break-all text-xs text-[var(--anc-muted-text)]">{o.email ?? "Sin correo"}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <Badges o={o} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-white">
                      {int(o.eventos_total)}
                      <span className="block text-xs text-neutral-400">{int(o.eventos_publicados)} publ.</span>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-white">{clp(o.venta_base)}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-white">{clp(o.comision_anc)}</td>
                    <td className="px-4 py-3 text-right text-white">
                      {access(o.id)}
                      <span className="block text-xs text-neutral-400">alta {fechaChile(o.created_at)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > shown.length ? (
            <p className="mt-3 text-center text-xs text-[var(--anc-muted-text)]">
              Mostrando las primeras {LIMIT}. Afina la búsqueda para ver el resto.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
