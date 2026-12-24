import Link from "next/link";
import type { ReactNode } from "react";
import type { Event, TicketType } from "@/lib/database.types";
import { resolveEventTheme } from "@/lib/event-themes";
import { sortTiers, tierStatus } from "@/lib/tiers";
import {
  activity,
  agenda,
  chileShortDate,
  chileTime,
  chileWeek,
  clp,
  currentTier,
  daysUntil,
  daysUntilText,
  eventInstant,
  monthLabel,
  occupancy,
  pickNextEvent,
  todayLabel,
  weekSales,
  type HomeOrder,
} from "@/lib/producer-home";
import InstallBanner from "@/components/pwa/install-banner";
import HomeStack, { type HomeStackItem } from "@/components/dashboard/home-stack";
import ShareEventButton from "@/components/dashboard/share-event-button";
import Tido from "@/components/tido";

export type HomeEventRow = Pick<Event, "id" | "title" | "slug" | "event_date" | "venue" | "image_url" | "status" | "theme" | "accent_color">;
export type HomeTierRow = Pick<
  TicketType,
  "id" | "event_id" | "name" | "base_price" | "quantity" | "sold_count" | "reserved_count" | "sales_start" | "sales_end" | "paused" | "created_at"
>;
type EventRow = HomeEventRow;

export interface HomeViewProps {
  name: string;
  mpConnected: boolean;
  events: HomeEventRow[];
  tiers: HomeTierRow[];
  weekOrders: HomeOrder[];
  recentOrders: HomeOrder[];
  now: number;
  /** Vendido en la caja en 7 días y por evento. Cero si no la usa. */
  barWeek?: number;
  barByEvent?: Record<string, number>;
}

const STATUS_LABEL: Record<Event["status"], string> = { draft: "Borrador", published: "Publicado", cancelled: "Cancelado" };

/** Inicio del panel. Solo dibuja: los datos llegan listos desde page.tsx. */
export default function HomeView({ name, mpConnected, events: rawEvents, tiers, weekOrders, recentOrders, now, barWeek = 0, barByEvent = {} }: HomeViewProps) {
  // La fecha del evento viene como hora de pared; aquí se pasa al instante real (ver eventInstant).
  const events = rawEvents.map((e) => ({ ...e, event_date: eventInstant(e.event_date) }));
  const week = weekSales(weekOrders, now);
  const next = pickNextEvent(events, now);
  const nextTiers = next ? sortTiers(tiers.filter((t) => t.event_id === next.id)) : [];
  const occ = occupancy(nextTiers);
  const onSale = currentTier(nextTiers, now);
  const feed = activity(recentOrders, tiers, events, now);
  const upcoming = agenda(events, tiers, now);
  const weekDays = chileWeek(now);
  const eventDays = new Set(events.filter((e) => e.status !== "cancelled").map((e) => chileDayOf(e.event_date)));
  const published = next?.status === "published";
  const days = next ? daysUntil(next.event_date, now) : null;

  const scanHref = next && published ? `/scan/${next.id}` : "/dashboard/entradas?tab=escaner";

  // Contenido de cada sección: el mismo en el bento de escritorio y en las tarjetas apiladas del celular.
  const nextBody = next ? (
    <>
      <Link href={`/dashboard/events/${next.id}/edit`} className="lg-hl flex gap-3.5 rounded-[18px] p-2.5">
        <Poster event={next} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
          <div className="flex flex-wrap gap-1.5">
            <Tag tone={published ? "accent" : "muted"}>{STATUS_LABEL[next.status]}</Tag>
            <Tag tone="muted">{daysUntilText(next.event_date, now)}</Tag>
          </div>
          <p className="truncate text-[15px] font-bold">{next.title}</p>
          <p className="truncate text-[12.5px] text-[var(--anc-muted-text)]">
            {chileShortDate(next.event_date)} · {chileTime(next.event_date)}
            {next.venue ? ` · ${next.venue}` : ""}
          </p>
          <Bar percent={occ.percent} className="mt-auto" />
          <p className="text-[12px] text-[var(--anc-muted-text)]">
            <b className="text-[var(--anc-text)]">{occ.sold}</b> de {occ.total} vendidas
            {barByEvent[next.id] ? <> · <b className="text-[var(--anc-text)]">{clp(barByEvent[next.id])}</b> en la barra</> : null}
          </p>
        </div>
      </Link>
      <Link
        href={`/dashboard/events/${next.id}/edit?tab=entradas`}
        className="mt-2.5 flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--anc-border-dark)] text-[12.5px] font-medium text-[var(--anc-muted-text)]"
      >
        <PlusGlyph className="h-4 w-4" /> Agregar tanda o código de descuento
      </Link>
    </>
  ) : (
    <Empty text="No tienes eventos próximos." href="/dashboard/events/new" cta="Crear evento" />
  );

  const feedBody = (max: number) =>
    feed.length === 0 ? (
      <Empty text="Aquí vas a ver cada compra apenas ocurra." />
    ) : (
      <ul className="flex flex-col gap-2">
        {feed.slice(0, max).map((item, i) => (
          <li key={item.id} className={`rounded-2xl px-3.5 py-2.5 ${i === 0 ? "lg-hl shadow-[0_14px_30px_-18px_rgba(0,0,0,.35)]" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-2 truncate text-[13.5px] font-bold">
                <span className={`h-2 w-2 shrink-0 rounded-full ${item.tone === "ok" ? "bg-[var(--anc-ok)]" : "bg-[var(--anc-warn)]"}`} />
                <span className="truncate">{item.title}</span>
              </p>
              {item.amount !== null ? <span className="shrink-0 text-[13px] font-semibold">{clp(item.amount)}</span> : null}
            </div>
            <p className="mt-0.5 flex justify-between gap-2 text-[12px] text-[var(--anc-muted-text)]">
              <span className="truncate">{item.detail}</span>
              <span className="shrink-0">{item.when}</span>
            </p>
          </li>
        ))}
      </ul>
    );

  const tiersBody =
    nextTiers.length === 0 ? (
      <Empty text="Tu próximo evento aún no tiene tandas." />
    ) : (
      <ul className="flex flex-col gap-1">
        {nextTiers.slice(0, 4).map((t) => {
          const pct = occupancy([t]).percent;
          const st = tierStatus(t, now);
          const isOn = st === "on_sale";
          return (
            <li key={t.id} className={`grid grid-cols-[1fr_1.3fr] items-center gap-3 rounded-2xl px-3 py-2.5 ${isOn ? "lg-hl shadow-[0_14px_28px_-18px_rgba(0,0,0,.35)]" : ""}`}>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold">{t.name}</p>
                <p className="truncate text-[11.5px] text-[var(--anc-muted-text)]">
                  {clp(t.base_price)} · {TIER_LABEL[st]}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Bar percent={pct} className="flex-1" />
                <span className="w-14 shrink-0 text-right text-[12px] font-semibold tabular-nums">
                  {t.sold_count}/{t.quantity}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    );

  const agendaBody = (max: number) => (
    <>
      <div className="grid grid-cols-7 text-center">
        {weekDays.map((d) => (
          <div key={d.key}>
            <span className="block text-[10.5px] text-[var(--anc-muted-text)]">{d.weekday}</span>
            <span
              className={`relative mt-1.5 inline-grid h-8 w-8 place-items-center rounded-full text-[13px] font-semibold ${
                d.today ? "anc-fab anc-on-dark text-white" : ""
              }`}
            >
              {d.day}
              {eventDays.has(d.key) && !d.today ? <span className="absolute -bottom-0.5 h-1.5 w-1.5 rounded-full bg-[var(--anc-accent)]" /> : null}
            </span>
          </div>
        ))}
      </div>
      {upcoming.length === 0 ? (
        <p className="mt-4 text-[12.5px] text-[var(--anc-muted-text)]">Nada agendado en las próximas 2 semanas.</p>
      ) : (
        <ul className="mt-3 flex flex-col">
          {upcoming.slice(0, max).map((item) => (
            <li key={`${item.kind}-${item.at}-${item.title}`}>
              <p className="flex items-center gap-2 py-1.5 text-[11.5px] font-semibold text-[var(--anc-muted-text)]">
                {chileShortDate(item.at)} · {chileTime(item.at)}
                <span className="flex-1 border-t border-dashed border-[var(--anc-border-dark)]" />
              </p>
              <Link href={`/dashboard/events/${item.eventId}/edit`} className="flex items-center gap-3 pb-1.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--anc-fill)] ${item.kind === "event" ? "text-[var(--anc-accent)]" : "text-[var(--anc-muted-text)]"}`}>
                  {item.kind === "event" ? <StarGlyph /> : <TicketGlyph />}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-[13.5px]">{item.title}</b>
                  <span className="block truncate text-[12px] text-[var(--anc-muted-text)]">{item.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  // Tarjetas apiladas del celular: título + resumen corto; se abre una a la vez.
  const stack: HomeStackItem[] = [
    {
      id: "evento",
      title: "Próximo evento",
      summary: next ? `${next.title} · ${daysUntilText(next.event_date, now)}` : "Sin eventos",
      icon: <StarGlyph />,
      content: nextBody,
    },
    { id: "actividad", title: "Actividad", summary: feed[0]?.when ?? "Sin ventas aún", icon: <PulseGlyph />, content: feedBody(3) },
    {
      id: "tandas",
      title: "Entradas por tanda",
      summary: onSale ? `${onSale.name} · ${occupancy([onSale]).percent}%` : nextTiers.length > 0 ? `${occ.percent}% vendido` : "Sin tandas",
      icon: <TicketGlyph />,
      content: tiersBody,
    },
    {
      id: "agenda",
      title: "Agenda",
      summary: upcoming[0] ? `${chileShortDate(upcoming[0].at)} · ${chileTime(upcoming[0].at)}` : "Nada próximo",
      icon: <CalendarGlyph />,
      content: agendaBody(2),
    },
  ];

  return (
    <div className="anc-home">
      <InstallBanner />

      {/* ---------- Saludo + accesos rápidos ---------- */}
      <div className="grid gap-3 lg:grid-cols-4 xl:grid-cols-[1.45fr_repeat(4,1fr)] lg:gap-3.5">
        <header className="flex items-center justify-between gap-4 lg:col-span-4 lg:flex-col lg:items-start lg:justify-center lg:pr-2 xl:col-span-1">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[var(--anc-muted-text)]">{todayLabel(now)}</p>
            <h1 className="mt-0.5 truncate text-[clamp(1.75rem,7vw,2.25rem)] leading-[1.05] lg:whitespace-normal">
              Hola, {name}
              <span className="hidden lg:inline">
                <br />
                ¿qué armamos hoy?
              </span>
            </h1>
            <p className="mt-3 hidden text-sm leading-relaxed text-[var(--anc-muted-text)] lg:block">
              {week.total + barWeek > 0 ? (
                <>
                  Vendiste <b className="text-[var(--anc-text)]">{clp(week.total + barWeek)}</b> esta semana
                  {barWeek > 0 ? <>, {clp(week.total)} en entradas y {clp(barWeek)} en la barra</> : null}.{" "}
                </>
              ) : null}
              {next && days !== null && days > 1 ? (
                <>
                  Faltan <b className="text-[var(--anc-text)]">{days} días</b> para {next.title}.
                </>
              ) : next && days !== null && days >= 0 ? (
                <>
                  {days === 0 ? "Hoy" : "Mañana"} es <b className="text-[var(--anc-text)]">{next.title}</b>.
                </>
              ) : null}
            </p>
          </div>
          <span className="lg relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full lg:hidden">
            <Tido mood="atento" width={34} motion="none" />
          </span>
        </header>

        {/* Ventas de la semana (celular; en escritorio va en el saludo) */}
        <section className="lg relative overflow-hidden rounded-[24px] px-5 py-3.5 lg:hidden" aria-label="Ventas de la semana">
          <p className="font-mono text-[10.5px] font-bold text-[var(--anc-at)]">Ventas esta semana</p>
          <p className="mt-1 text-[30px] font-bold leading-none tracking-[-0.04em]">{clp(week.total + barWeek)}</p>
          <p className={`mt-2 text-[12.5px] font-semibold ${week.total > 0 ? "text-[var(--anc-ok)]" : "text-[var(--anc-muted-text)]"}`}>
            {barWeek > 0 ? `Entradas ${clp(week.total)} · Barra ${clp(barWeek)}` : week.change === null ? `${week.tickets} entradas en 7 días` : `${week.change >= 0 ? "▲" : "▼"} ${Math.abs(week.change)}% vs semana pasada`}
          </p>
          <Spark values={week.days} className="absolute right-5 top-4 h-12" />
        </section>

        <div className="grid grid-cols-4 gap-2 lg:contents">
          <QuickAction href="/dashboard/events/new" label="Nuevo" longLabel="Nuevo evento" hint="Arma y publica en minutos" icon={<PlusGlyph />} primary />
          <QuickAction href={scanHref} label="Escanear" hint="Abre la puerta en 1 toque" icon={<ScanGlyph />} />
          {next && published ? (
            <ShareEventButton
              slug={next.slug}
              title={next.title}
              className="lg anc-qa group relative flex h-[72px] flex-col justify-end rounded-[20px] p-2.5 text-left lg:h-[172px] lg:rounded-[22px] lg:p-4"
              copiedLabel={<span className="text-[13px] font-semibold text-[var(--anc-ok)]">Link copiado ✓</span>}
            >
              <QaBody label="Compartir" hint="Link, WhatsApp e historia" icon={<ShareGlyph />} />
            </ShareEventButton>
          ) : (
            <QuickAction href="/dashboard/events" label="Compartir" hint="Publica un evento primero" icon={<ShareGlyph />} />
          )}
          <QuickAction
            href={next ? `/api/dashboard/events/${next.id}/export` : "/dashboard/entradas"}
            label="Exportar"
            hint="Asistentes en .csv"
            icon={<DownloadGlyph />}
            download={Boolean(next)}
          />
        </div>
      </div>

      {events.length === 0 ? (
        <section className="lg mt-3.5 flex flex-col items-center rounded-[28px] px-6 py-12 text-center">
          <Tido mood="feliz" width={190} className="mb-2" />
          <h2 className="text-2xl">Tu primer evento te espera</h2>
          <p className="mt-2 max-w-sm text-sm text-[var(--anc-muted-text)]">
            Créalo en unos minutos y comparte el link para empezar a vender. Aquí vas a ver tus ventas, tu agenda y cada compra en vivo.
          </p>
          <Link href="/dashboard/events/new" className="neon mt-6 inline-flex min-h-12 items-center rounded-[18px] px-6 text-sm">
            + Crear evento
          </Link>
        </section>
      ) : (
        <>
          {/* ---------- Celular: tarjetas apiladas (todo en una pantalla) ---------- */}
          <div className="mt-3 flex flex-col gap-2 lg:hidden">
            {!mpConnected ? (
              <Link
                href="/dashboard/mercadopago/connect"
                className="anc-promo anc-on-dark flex min-h-[52px] items-center justify-between gap-3 rounded-[22px] px-4 text-white"
              >
                <span className="min-w-0">
                  <b className="block truncate text-[14px]">Conecta Mercado Pago</b>
                  <span className="block truncate text-[11.5px] text-white/90">Para recibir el dinero de tus ventas</span>
                </span>
                <span className="shrink-0 rounded-full bg-white/95 px-3.5 py-1.5 text-[12px] font-semibold text-[#111]">Conectar</span>
              </Link>
            ) : null}
            <HomeStack items={stack} initial="evento" />
          </div>

          {/* ---------- Escritorio: bento ---------- */}
          <div className="mt-3.5 hidden gap-3.5 lg:grid lg:grid-cols-3">
            <Card title="Próximo evento" action={next ? { href: `/dashboard/events/${next.id}/edit`, label: "Editar" } : undefined} className="lg:col-start-2 lg:row-start-1">
              {nextBody}
            </Card>

            <Card title="Actividad" action={{ href: "/dashboard/entradas", label: "Ver todo" }} className="lg:col-start-1 lg:row-start-1">
              {feedBody(6)}
            </Card>

            <div className="grid grid-cols-2 gap-3.5 lg:col-start-3 lg:row-start-2 lg:grid-cols-1">
              <RingCard
                percent={occ.percent}
                color="var(--anc-accent)"
                labelColor="var(--anc-at)"
                label="Ocupación"
                value={next ? `${occ.sold} de ${occ.total}` : "—"}
                detail={next ? next.title : "Sin evento próximo"}
              />
              <RingCard
                percent={onSale ? occupancy([onSale]).percent : 0}
                color="var(--anc-ok)"
                labelColor="var(--anc-ok)"
                label="En venta"
                value={onSale ? `${onSale.sold_count} de ${onSale.quantity}` : "—"}
                detail={onSale ? onSale.name : "Ninguna a la venta"}
              />
            </div>

            <Card title="Entradas por tanda" action={next ? { href: `/dashboard/events/${next.id}/edit?tab=ventas`, label: "Ventas" } : undefined} className="lg:col-start-1 lg:row-start-2">
              {tiersBody}
            </Card>

            <Card title={monthLabel(now)} className="lg:col-start-3 lg:row-start-1">
              {agendaBody(6)}
            </Card>

            <Promo next={next && published ? next : null} mpConnected={mpConnected} />
          </div>
        </>
      )}
    </div>
  );
}

const TIER_LABEL: Record<ReturnType<typeof tierStatus>, string> = {
  on_sale: "En venta",
  upcoming: "Próximamente",
  ended: "Cerrada",
  sold_out: "Agotada",
  paused: "Pausada",
};

function chileDayOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function Card({
  title,
  action,
  className = "",
  children,
}: {
  title: string;
  action?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`lg min-w-0 rounded-[26px] p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="truncate text-[17px]">{title}</h2>
        {action ? (
          <Link href={action.href} className="shrink-0 text-[12.5px] font-medium text-[var(--anc-muted-text)] hover:text-[var(--anc-text)]">
            {action.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--anc-fill-soft)] px-4 py-5 text-center text-[13px] text-[var(--anc-muted-text)]">
      {text}
      {href && cta ? (
        <Link href={href} className="mt-2 block font-semibold text-[var(--anc-at)]">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

function QaBody({ label, longLabel, hint, icon, primary }: { label: string; longLabel?: string; hint: string; icon: ReactNode; primary?: boolean }) {
  return (
    <>
      <span
        className={`absolute left-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-[11px] lg:left-4 lg:top-4 lg:h-[52px] lg:w-[52px] lg:rounded-2xl ${
          primary ? "anc-fab anc-on-dark text-white" : "border border-[var(--anc-border)] bg-[var(--anc-fill)] text-[var(--anc-accent)]"
        }`}
      >
        {icon}
      </span>
      <span className="text-[12.5px] font-semibold lg:text-[14.5px]">
        <span className="lg:hidden">{label}</span>
        <span className="hidden lg:inline">{longLabel ?? label}</span>
      </span>
      <span className="hidden text-[11.5px] text-[var(--anc-muted-text)] lg:block">{hint}</span>
    </>
  );
}

function QuickAction({
  href,
  label,
  longLabel,
  hint,
  icon,
  primary,
  download,
}: {
  href: string;
  label: string;
  longLabel?: string;
  hint: string;
  icon: ReactNode;
  primary?: boolean;
  download?: boolean;
}) {
  const className = "lg anc-qa group relative flex h-[72px] flex-col justify-end rounded-[20px] p-2.5 transition-transform active:scale-[.97] lg:h-[172px] lg:rounded-[22px] lg:p-4";
  if (download) {
    return (
      <a href={href} download className={className}>
        <QaBody label={label} longLabel={longLabel} hint={hint} icon={icon} primary={primary} />
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      <QaBody label={label} longLabel={longLabel} hint={hint} icon={icon} primary={primary} />
    </Link>
  );
}

function Tag({ tone, children }: { tone: "accent" | "muted"; children: ReactNode }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
        tone === "accent" ? "bg-[var(--anc-accent)]/15 text-[var(--anc-at)]" : "bg-[var(--anc-fill)] text-[var(--anc-muted-text)]"
      }`}
    >
      {children}
    </span>
  );
}

function Bar({ percent, className = "" }: { percent: number; className?: string }) {
  return (
    <span className={`lg-track block h-1.5 overflow-hidden rounded-full ${className}`} role="img" aria-label={`${percent}%`}>
      <span className="block h-full rounded-full bg-[var(--anc-accent)]" style={{ width: `${Math.max(percent, percent > 0 ? 4 : 0)}%` }} />
    </span>
  );
}

function Spark({ values, className = "" }: { values: number[]; className?: string }) {
  const max = Math.max(...values, 1);
  return (
    <span className={`flex items-end gap-[5px] ${className}`} aria-hidden="true">
      {values.map((v, i) => (
        <span
          key={i}
          className={`w-[9px] rounded-[4px] bg-[var(--anc-accent)] ${i === values.length - 1 ? "" : "opacity-35"}`}
          style={{ height: `${Math.max(12, (v / max) * 100)}%` }}
        />
      ))}
    </span>
  );
}

function RingCard({
  percent,
  color,
  labelColor,
  label,
  value,
  detail,
}: {
  percent: number;
  color: string;
  labelColor: string;
  label: string;
  value: string;
  detail: string;
}) {
  const size = 58;
  const w = 6;
  const r = (size - w) / 2;
  const c = 2 * Math.PI * r;
  return (
    <section className="lg flex min-w-0 items-center gap-3 rounded-[24px] p-3 lg:gap-4 lg:p-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 lg:h-[68px] lg:w-[68px]" role="img" aria-label={`${label}: ${percent}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lg-track)" strokeWidth={w} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={`${(c * percent) / 100} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="53%" textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="700" fill="var(--anc-text)">
          {percent}%
        </text>
      </svg>
      <div className="min-w-0">
        <p className="truncate font-mono text-[9.5px] font-bold" style={{ color: labelColor }}>
          {label}
        </p>
        <p className="truncate text-[13.5px] font-bold">{value}</p>
        <p className="truncate text-[11.5px] text-[var(--anc-muted-text)]">{detail}</p>
      </div>
    </section>
  );
}

function Poster({ event }: { event: EventRow }) {
  const theme = resolveEventTheme(event.theme, event.accent_color);
  return (
    <span className="relative h-[98px] w-[78px] shrink-0 overflow-hidden rounded-xl shadow-[0_10px_20px_-10px_rgba(0,0,0,.6)]">
      {event.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura del afiche ya subido por la productora
        <img src={event.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="flex h-full w-full items-end p-1.5" style={{ backgroundImage: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}>
          <span className="line-clamp-3 text-[13px] font-black leading-[.95]" style={{ color: theme.ink }}>
            {event.title}
          </span>
        </span>
      )}
    </span>
  );
}

function Promo({ next, mpConnected }: { next: EventRow | null; mpConnected: boolean }) {
  const shell =
    "anc-promo anc-on-dark relative flex min-h-[250px] flex-col items-center justify-center gap-2 overflow-hidden rounded-[26px] px-6 py-7 text-center text-white lg:col-start-2 lg:row-start-2";
  const button = "mt-1.5 inline-flex min-h-11 items-center rounded-[18px] bg-white/95 px-5 text-[13px] font-semibold text-[#111]";
  if (!mpConnected) {
    return (
      <section className={shell}>
        <Tido mood="feliz" width={120} motion="none" />
        <h2 className="text-[21px]">Conecta Mercado Pago</h2>
        <p className="max-w-[16rem] text-[12.5px] text-white/90">Para recibir el dinero de tus ventas directo en tu cuenta.</p>
        <Link href="/dashboard/mercadopago/connect" className={button}>
          Conectar
        </Link>
      </section>
    );
  }
  if (next) {
    return (
      <section className={shell}>
        <Tido mood="feliz" width={120} motion="none" />
        <h2 className="max-w-full truncate text-[21px]">Comparte {next.title}</h2>
        <p className="max-w-[16rem] text-[12.5px] text-white/90">Mientras más se mueve el link, más entradas vendes.</p>
        <ShareEventButton slug={next.slug} title={next.title} className={button} copiedLabel="Link copiado ✓">
          Compartir link
        </ShareEventButton>
      </section>
    );
  }
  return (
    <section className={shell}>
      <Tido mood="piensa" width={110} motion="none" />
      <h2 className="text-[21px]">¿Qué viene ahora?</h2>
      <p className="max-w-[16rem] text-[12.5px] text-white/90">Arma tu próximo evento y deja la venta andando sola.</p>
      <Link href="/dashboard/events/new" className={button}>
        Nuevo evento
      </Link>
    </section>
  );
}

/* ---------- Íconos ---------- */

function Svg({ className = "h-[18px] w-[18px] lg:h-6 lg:w-6", children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {children}
    </svg>
  );
}
function PlusGlyph({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}
function ScanGlyph() {
  return (
    <Svg>
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" />
    </Svg>
  );
}
function ShareGlyph() {
  return (
    <Svg>
      <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </Svg>
  );
}
function DownloadGlyph() {
  return (
    <Svg>
      <path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M5 19h14" />
    </Svg>
  );
}
function StarGlyph() {
  return (
    <Svg className="h-[18px] w-[18px]">
      <path d="m12 4 2.3 4.9 5.2.6-3.9 3.6 1.1 5.2L12 15.6l-4.7 2.7 1.1-5.2-3.9-3.6 5.2-.6Z" />
    </Svg>
  );
}
function TicketGlyph() {
  return (
    <Svg className="h-[18px] w-[18px]">
      <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a1.5 1.5 0 0 0 0 3v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a1.5 1.5 0 0 0 0-3V8Z" />
    </Svg>
  );
}
function PulseGlyph() {
  return (
    <Svg className="h-[18px] w-[18px]">
      <path d="M3 12h4l2.5-6 5 12 2.5-6H21" />
    </Svg>
  );
}
function CalendarGlyph() {
  return (
    <Svg className="h-[18px] w-[18px]">
      <path d="M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
    </Svg>
  );
}
