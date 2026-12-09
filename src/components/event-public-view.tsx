import Link from "next/link";
import type { Event, TicketType } from "@/lib/database.types";
import BuyForm from "@/app/(app)/events/[id]/buy-form";
import FloatingAccessButton from "@/components/floating-access-button";
import ScrollReveal from "@/components/scroll-reveal";
import Tico from "@/components/tico";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import { resolveEventTheme } from "@/lib/event-themes";
import { eventDateParts } from "@/lib/event-date";

export default function EventPublicView({
  event,
  ticketTypes,
  isLoggedIn,
  organizerName,
  serverNow,
  salesSuspended = false,
  guestCheckout = false,
}: {
  event: Event;
  ticketTypes: TicketType[] | null;
  isLoggedIn: boolean;
  organizerName: string | null;
  serverNow: number;
  /** La productora está suspendida: se muestra el aviso y se deshabilita la compra. */
  salesSuspended?: boolean;
  /** La productora permite comprar sin cuenta (compra directa). */
  guestCheckout?: boolean;
}) {
  const { weekday, day, month, time } = eventDateParts(event.event_date);
  const hasTickets = !!ticketTypes && ticketTypes.length > 0;
  const theme = resolveEventTheme(event.theme, event.accent_color);

  return (
    <main className="anc-panel anc-liquid min-h-screen overflow-x-clip bg-[var(--anc-bg)] text-[var(--anc-text)]">
      <LiquidWallpaper photo={event.image_url} />
      <ScrollReveal />

      {/* ---------- Hero fusionado: imagen de fondo + título, datos y compra encima ---------- */}
      <section className="anc-on-dark anc-hero relative isolate flex min-h-[72svh] items-end overflow-hidden lg:min-h-[calc(100svh-4.5rem)]">
        {event.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.image_url}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-20 h-full w-full object-cover lg:scale-110 lg:opacity-50 lg:blur-2xl"
          />
        ) : (
          <div
            className="absolute inset-0 -z-20"
            style={{
              backgroundColor: "#0b0a12",
              backgroundImage: `radial-gradient(circle at 80% 12%, ${theme.from}99, transparent 46%), radial-gradient(circle at 12% 80%, ${theme.from}40, transparent 44%)`,
            }}
          />
        )}
        {/* Degradado hacia el fondo de la página: el hero se funde con el contenido. */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,.15) 28%, rgba(0,0,0,.78) 70%, #000 100%)",
          }}
        />

        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-10 pt-24 sm:px-8 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-14 lg:pb-16">
          <div className="min-w-0">
            {organizerName ? (
              <p className="mb-3 flex items-center gap-2.5 font-mono text-[11px] font-bold uppercase tracking-[.18em] text-white/70">
                {event.organizer_logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={event.organizer_logo_url} alt="" className="h-7 max-w-[7rem] object-contain" />
                ) : null}
                <span className="truncate">Una producción de {organizerName}</span>
              </p>
            ) : null}

            <h1 className="text-[clamp(3rem,13vw,8.5rem)] uppercase leading-[.92] text-white [overflow-wrap:anywhere]">
              {event.title}
            </h1>

            <dl className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <div>
                <dt className="sr-only">Fecha</dt>
                <dd className="text-lg font-bold capitalize text-white sm:text-xl">
                  {weekday} {day} <span style={{ color: theme.from === "#3a3a3a" ? "#fff" : theme.from }}>{month}</span>
                  <span className="text-white/60"> · {time}</span>
                </dd>
              </div>
              {event.venue ? (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Lugar</dt>
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/60" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" strokeLinejoin="round" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  <dd className="text-lg text-white/85 sm:text-xl">{event.venue}</dd>
                </div>
              ) : null}
            </dl>

            <div id="hero-cta" className="mt-7">
              {salesSuspended ? (
                <p role="status" className="inline-flex min-h-12 items-center rounded-full border border-white/25 bg-white/[.07] px-6 text-sm font-semibold text-white">
                  Ventas no disponibles por ahora
                </p>
              ) : hasTickets ? (
                <a
                  href="#entradas"
                  className="neon neon--lg w-full uppercase tracking-[.04em] sm:w-auto"
                >
                  Comprar entradas <span aria-hidden="true">→</span>
                </a>
              ) : (
                <p className="inline-flex min-h-12 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white/80">
                  Entradas disponibles pronto
                </p>
              )}
            </div>
          </div>

          {/* Flyer: chico y nítido al lado en escritorio; en celular ya es el fondo. */}
          {event.image_url ? (
            <div className="hidden w-72 shrink-0 lg:block xl:w-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.image_url}
                alt={`Flyer de ${event.title}`}
                className="aspect-[4/5] w-full rounded-2xl border border-white/15 object-cover shadow-[0_30px_70px_-20px_rgba(0,0,0,.8)]"
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* ---------- Detalle y compra: en el celular sube como una hoja de vidrio sobre el afiche ---------- */}
      <div className="anc-buy-sheet relative z-10 -mt-8 rounded-t-[30px] pb-28 lg:mt-0">
        <span aria-hidden="true" className="mx-auto block h-[5px] w-10 translate-y-2.5 rounded-full bg-[var(--anc-border-dark)] lg:hidden" />
        <div
          className={`mx-auto grid w-full gap-10 px-4 pt-7 sm:px-8 lg:pt-12 ${
            event.description ? "max-w-6xl lg:grid-cols-[1fr_26rem] lg:gap-16" : "max-w-xl"
          }`}
        >
          <div className="min-w-0">
            {event.description ? (
              <div className="reveal">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-[var(--anc-at)]">
                  Sobre el evento
                </p>
                <p className="mt-3 max-w-[62ch] whitespace-pre-line text-base leading-7 text-neutral-300">
                  {event.description}
                </p>
              </div>
            ) : null}
          </div>

          <section id="entradas" className="anc-buy-card reveal min-w-0 scroll-mt-24">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-[var(--anc-muted-text)]">Tu acceso</p>
                <h2 className="mt-1 text-4xl uppercase leading-none text-white">Entradas</h2>
              </div>
              <Tico pose="pulgar" width={78} className="-mb-1 shrink-0" />
            </div>

            <div className="mt-5">
              {!hasTickets ? (
                <p className="text-neutral-400">Este evento todavía no tiene entradas disponibles.</p>
              ) : (
                <BuyForm
                  eventId={event.id}
                  eventSlug={event.slug}
                  ticketTypes={ticketTypes!}
                  isLoggedIn={isLoggedIn}
                  serverNow={serverNow}
                  salesSuspended={salesSuspended}
                  guestCheckout={guestCheckout}
                />
              )}
            </div>
          </section>
        </div>

        <div className="mx-auto mt-14 w-full max-w-6xl px-4 sm:px-8">
          <Link
            href="/productores"
            className="inline-flex min-h-11 items-center gap-1.5 border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-[.16em] text-neutral-500 transition-colors hover:text-neutral-300"
          >
            <Tico pose="idle" width={34} motion="none" className="opacity-90" />
            Powered by ANC Tickets — crea tu propio evento gratis
          </Link>
        </div>
      </div>

      {hasTickets ? <FloatingAccessButton /> : null}
    </main>
  );
}
