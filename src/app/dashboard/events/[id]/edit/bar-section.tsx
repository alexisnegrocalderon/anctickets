import { Card, LinkButton } from "@/components/dashboard/ui";
import { LockIcon } from "@/components/dashboard/lock-icon";
import type { EventBar } from "@/lib/pos/totals";

const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

/** Entradas y barra juntas: lo que vendió la noche completa. */
export function EventTotalCard({ tickets, bar }: { tickets: number; bar: number }) {
  const total = tickets + bar;
  return (
    <Card className="mb-3">
      <p className="text-sm font-semibold text-[var(--anc-muted-text)]">Todo el evento</p>
      <p className="mt-1 text-4xl font-bold leading-none text-white">{clp(total)}</p>
      <div className="mt-4 flex h-2.5 gap-1" aria-hidden="true">
        {tickets > 0 ? <span className="rounded-full bg-[var(--anc-accent)]" style={{ width: `${(100 * tickets) / total}%` }} /> : null}
        <span className="flex-1 rounded-full bg-[var(--anc-text)] opacity-60" />
      </div>
      <p className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm text-[var(--anc-muted-text)]">
        <span>Entradas <b className="text-white">{clp(tickets)}</b></span>
        <span>Barra <b className="text-white">{clp(bar)}</b></span>
      </p>
    </Card>
  );
}

/** Lo que vendió la caja en este evento. */
export default function BarSection({ bar, locked = false }: { bar: EventBar | null; locked?: boolean }) {
  if (!bar && locked) {
    return (
      <Card className="mb-6">
        <h2 className="flex items-center gap-2.5 text-2xl text-white">Barra <LockIcon className="h-5 w-5" /></h2>
        <p className="mb-4 mt-1 text-sm text-[var(--anc-muted-text)]">Con el plan Caja, lo que vendas en la barra se suma aquí, junto a tus entradas.</p>
        <LinkButton href="/dashboard/caja">Ver cómo es</LinkButton>
      </Card>
    );
  }
  if (!bar) {
    return (
      <Card className="mb-6">
        <h2 className="text-2xl text-white">Barra</h2>
        <p className="mb-4 mt-1 text-sm text-[var(--anc-muted-text)]">
          Todavía no hay ventas de la caja en este evento. Para que se sumen aquí, elige el evento en el punto de venta de tus máquinas.
        </p>
        <LinkButton href="/dashboard/caja/maquinas">Elegir en Máquinas</LinkButton>
      </Card>
    );
  }
  return (
    <Card className="mb-6">
      <h2 className="mb-4 text-2xl text-white">Barra</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <p className="text-2xl font-bold text-[var(--anc-accent)]">{clp(bar.total)}</p>
          <p className="text-sm text-neutral-300">Vendido en la caja</p>
          <p className="text-xs text-neutral-500">Sin propinas ni ventas anuladas.</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{bar.count}</p>
          <p className="text-sm text-neutral-300">{bar.count === 1 ? "Venta" : "Ventas"}</p>
          <p className="text-xs text-neutral-500">Promedio {clp(bar.total / bar.count)}</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{clp(bar.tips)}</p>
          <p className="text-sm text-neutral-300">Propinas</p>
        </div>
      </div>
      <div className="mt-5 grid gap-x-10 gap-y-5 border-t border-white/10 pt-4 text-sm sm:grid-cols-2">
        <Rows title="Lo más vendido" rows={bar.products.map((p) => ({ name: `${p.name} x ${p.quantity}`, total: p.total }))} />
        <Rows title="Por punto de venta" rows={bar.points.map((p) => ({ name: p.name, total: p.total }))} />
      </div>
    </Card>
  );
}

function Rows({ title, rows }: { title: string; rows: { name: string; total: number }[] }) {
  return (
    <div>
      <h3 className="mb-2 font-semibold text-white">{title}</h3>
      <dl className="grid gap-1.5">
        {rows.map((r) => (
          <div key={r.name} className="flex justify-between gap-3">
            <dt className="min-w-0 text-neutral-400">{r.name}</dt>
            <dd className="font-semibold text-white">{clp(r.total)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
