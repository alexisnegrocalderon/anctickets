import Link from "next/link";
import type { ReactNode } from "react";
import type { SeriesPoint, summarizeSales } from "@/lib/admin-stats";
import { clp, int } from "@/lib/admin-format";
import { todayLabel } from "@/lib/producer-home";
import { SalesBars, StatTile } from "@/components/admin/parts";
import HomeStack, { type HomeStackItem } from "@/components/dashboard/home-stack";

export interface AdminHomeViewProps {
  now: number;
  summary: ReturnType<typeof summarizeSales>;
  series: SeriesPoint[];
  orgs: { total: number; active: number; withMp: number; suspended: number };
  attention: { clave: string; titulo: string; detalle: string }[];
  loadError: string | null | undefined;
}

/**
 * Inicio de la administración, con las mismas reglas que el Inicio de la productora:
 * arriba lo cobrado y los accesos rápidos; lo demás en tarjetas apiladas (en el celular
 * se abre una a la vez; en escritorio quedan todas abiertas). Solo dibuja.
 */
export default function AdminHomeView({ now, summary, series, orgs, attention, loadError }: AdminHomeViewProps) {
  const week = series.slice(-7);
  const { active, withMp, suspended } = orgs;
  const withoutMp = orgs.total - withMp;
  const periods = [
    { label: "Hoy", t: summary.today },
    { label: "Últimos 7 días", t: summary.last7 },
    { label: "Últimos 30 días", t: summary.last30 },
    { label: "Total", t: summary.all },
  ];

  const attentionBody =
    attention.length === 0 ? (
      <p className="flex items-center gap-2 rounded-2xl bg-[var(--anc-fill)] px-3.5 py-3 text-sm font-semibold text-[var(--anc-ok)]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#34C759]" aria-hidden="true" />
        Todo en orden: ningún indicador en alerta.
      </p>
    ) : (
      <ul className="flex flex-col gap-1.5">
        {attention.map((a) => (
          <li key={a.clave}>
            <Link href="/admin/salud" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-[var(--anc-bad-bg)] px-3.5 py-2.5 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF3B30]" aria-hidden="true" />
                <span className="min-w-0 break-words">{a.titulo}</span>
              </span>
              <span className="shrink-0 font-semibold text-[var(--anc-bad)]">{a.detalle}</span>
            </Link>
          </li>
        ))}
      </ul>
    );

  const periodsBody = (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
      {periods.map(({ label, t }, i) => (
        <div key={label} className={`min-w-0 rounded-2xl px-3.5 py-3 ${i === 1 ? "lg-hl" : "bg-[var(--anc-fill)]"}`}>
          <p className="truncate font-mono text-[10px] font-bold uppercase tracking-[.12em] text-[var(--anc-muted-text)]">{label}</p>
          <p className="mt-1 truncate text-[19px] font-bold tracking-[-0.03em] lg:text-2xl">{clp(t.total)}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-[var(--anc-muted-text)]">
            Comisión <b className="text-[var(--anc-text)]">{clp(t.comision)}</b> · {int(t.entradas)} {t.entradas === 1 ? "entrada" : "entradas"}
          </p>
        </div>
      ))}
    </div>
  );

  const platformBody = (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        <StatTile label="Entradas vendidas" value={int(summary.all.entradas)} sub={`${int(summary.all.ordenes)} órdenes pagadas`} />
        <StatTile label="Productoras activas" value={int(active)} sub={`${int(orgs.total)} en total`} />
        <StatTile label="Con Mercado Pago" value={int(withMp)} sub="cuenta conectada" />
        <StatTile label="Suspendidas" value={int(suspended)} sub={suspended > 0 ? "sin ventas nuevas" : "ninguna"} />
      </div>
      <Link href="/admin/productoras" className="mt-2.5 flex min-h-11 items-center justify-center rounded-2xl bg-[var(--anc-fill)] text-[13px] font-semibold text-[var(--anc-at)]">
        Ver todas las productoras →
      </Link>
    </>
  );

  const stack: HomeStackItem[] = [
    {
      id: "atencion",
      title: "Atención",
      summary: attention.length === 0 ? "Todo en orden" : `${attention.length} ${attention.length === 1 ? "alerta" : "alertas"}`,
      icon: <Glyph d="M12 8v5M12 16.5v.5M10.3 4.3 3 17a2 2 0 0 0 1.7 3h14.6a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" small />,
      content: attentionBody,
    },
    {
      id: "ventas",
      title: "Ventas y comisión",
      summary: `Hoy ${clp(summary.today.total)}`,
      icon: <Glyph d="M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.6 4.5 3 4.5 1.4 4.5 3.2-2 3-4.5 3-4.5-1.3-4.5-3" small />,
      content: periodsBody,
    },
    {
      id: "plataforma",
      title: "Productoras",
      summary: `${int(active)} activas · ${int(withoutMp)} sin MP`,
      icon: <Glyph d="M4 20V9l8-5 8 5v11M9 20v-6h6v6" small />,
      content: platformBody,
    },
    { id: "grafico", title: "Últimos 30 días", summary: clp(summary.last30.total), icon: <Glyph d="M5 20V10M10 20V4M15 20v-8M20 20v-5" small />, content: <SalesBars points={series} /> },
  ];

  return (
    <div>
      <header className="pr-14 md:pr-0">
        <p className="text-[13px] font-medium text-[var(--anc-muted-text)]">{todayLabel(now)} · Administración</p>
        <h1 className="mt-0.5 text-[clamp(1.75rem,7vw,2.25rem)] leading-[1.05]">ANC Tickets</h1>
      </header>

      {loadError ? (
        <p role="alert" className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {loadError} Revisa que la migración 0010 esté aplicada.
        </p>
      ) : null}

      <div className="mt-3.5 grid gap-3 lg:grid-cols-[1.45fr_repeat(4,1fr)] lg:gap-3.5">
        <section className="lg relative overflow-hidden rounded-[24px] px-5 py-3.5 lg:flex lg:flex-col lg:justify-center lg:py-5" aria-label="Cobrado en los últimos 7 días">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[.12em] text-[var(--anc-at)]">Cobrado últimos 7 días</p>
          <p className="mt-1 text-[30px] font-bold leading-none tracking-[-0.04em]">{clp(summary.last7.total)}</p>
          <p className="mt-2 text-[12.5px] font-semibold text-[var(--anc-muted-text)]">
            Comisión ANC <b className="text-[var(--anc-text)]">{clp(summary.last7.comision)}</b> · {int(summary.last7.entradas)} entradas
          </p>
          <Spark values={week.map((p) => p.total)} />
        </section>

        <div className="grid grid-cols-4 gap-2 lg:contents">
          <QuickAction href="/admin/productoras?buscar=1" label="Buscar" hint="Productora o correo" primary icon={<Glyph d="M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM16 16l4 4" />} />
          <QuickAction href="/admin/interes" label="Interés" hint="Quién pidió funciones" icon={<Glyph d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />} />
          <QuickAction href="/admin/salud" label="Salud" hint="Pagos, correos y tareas" badge={attention.length} icon={<Glyph d="M3 12h4l2.5-6 5 12 2.5-6H21" />} />
          <QuickAction href="/admin/seguridad" label="Seguridad" hint="Clave y Face ID" icon={<Glyph d="M12 3.5 5 6v5.5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6l-7-2.5Z" />} />
        </div>
      </div>

      <div className="mt-3 lg:mt-3.5">
        <HomeStack items={stack} initial={attention.length > 0 ? "atencion" : "ventas"} desktopOpen />
      </div>
    </div>
  );
}

function Glyph({ d, small }: { d: string; small?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={small ? "h-[18px] w-[18px]" : "h-[18px] w-[18px] lg:h-6 lg:w-6"}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return (
    <span className="absolute right-5 top-4 flex h-12 items-end gap-[5px] lg:static lg:mt-4 lg:h-10" aria-hidden="true">
      {values.map((v, i) => (
        <span
          key={i}
          className={`w-[8px] rounded-[4px] bg-[var(--anc-vermilion)] ${i === values.length - 1 ? "" : "opacity-35"}`}
          style={{ height: `${Math.max(12, (v / max) * 100)}%` }}
        />
      ))}
    </span>
  );
}

function QuickAction({
  href,
  label,
  hint,
  icon,
  primary,
  badge = 0,
}: {
  href: string;
  label: string;
  hint: string;
  icon: ReactNode;
  primary?: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      className="lg relative flex h-[72px] flex-col justify-end rounded-[20px] p-2.5 transition-transform active:scale-[.97] lg:h-[160px] lg:rounded-[22px] lg:p-4"
    >
      <span
        className={`absolute left-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-[11px] lg:left-4 lg:top-4 lg:h-[52px] lg:w-[52px] lg:rounded-2xl ${
          primary ? "anc-fab anc-on-dark text-white" : "border border-[var(--anc-border)] bg-[var(--anc-fill)] text-[var(--anc-vermilion)]"
        }`}
      >
        {icon}
      </span>
      {badge > 0 ? (
        <span
          aria-label={`${badge} ${badge === 1 ? "alerta" : "alertas"}`}
          className="anc-on-dark absolute right-2.5 top-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#FF3B30] px-1 text-[10.5px] font-extrabold text-white lg:right-4 lg:top-4"
        >
          {badge}
        </span>
      ) : null}
      <span className="text-[12.5px] font-semibold lg:text-[14.5px]">{label}</span>
      <span className="hidden text-[11.5px] text-[var(--anc-muted-text)] lg:block">{hint}</span>
    </Link>
  );
}
