import type { CSSProperties } from "react";
import Link from "next/link";
import type { Event, TicketType } from "@/lib/database.types";
import BuyForm from "@/app/(app)/events/[id]/buy-form";
import EventPoster from "@/components/event-poster";
import FloatingAccessButton from "@/components/floating-access-button";
import ScrollReveal from "@/components/scroll-reveal";
import Tido from "@/components/tido";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import { resolveEventTheme } from "@/lib/event-themes";
import type { FlyerPalette } from "@/lib/flyer-color";
import { darken } from "@/lib/color";
import { cleanLogoUrl } from "@/lib/logo-clean";
import { eventDateParts } from "@/lib/event-date";

export default function EventPublicView({
  event,
  palette = null,
  ticketTypes,
  isLoggedIn,
  organizerName,
  serverNow,
  salesSuspended = false,
  guestCheckout = false,
}: {
  event: Event;
  /** Colores sacados del flyer (o elegidos por la productora). Sin ellos, el verde de TIDO. */
  palette?: FlyerPalette | null;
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
  // El primer párrafo, si es corto, abre en grande; el resto va como texto.
  const [first = "", ...others] = (event.description ?? "").trim().split(/\n\s*\n/);
  const opens = first.length > 0 && first.length <= 160 && others.length > 0;
  const lead = opens ? first : null;
  const body = opens ? others.join("\n\n") : (event.description ?? "").trim();

  return (
    <main
      className={`anc-panel anc-liquid min-h-screen overflow-x-clip bg-[var(--anc-bg)] text-[var(--anc-text)] ${palette ? "anc-flyer" : ""}`}
      style={
        palette
          ? ({
              "--flyer-accent": palette.accent,
              "--flyer-hover": palette.hover,
              "--flyer-ink": palette.ink,
              "--flyer-on-light": palette.onLight,
              "--flyer-on-dark": palette.onDark,
            } as CSSProperties)
          : undefined
      }
    >
      {/* Para lo que queda fuera de <main>: la barra del sitio y el fondo que Safari usa arriba siguen al flyer. */}
      {palette ? <style>{`html{--page-top:${darken(palette.accent, 0.62)};--bar-tint:${palette.accent};--bar-fill:26%}`}</style> : null}
      <LiquidWallpaper photo={event.image_url} />
      <ScrollReveal />

      {/* ---------- Portada: el flyer entero al frente y su color llenando el fondo ---------- */}
      <section
        className={`anc-on-dark anc-hero relative isolate flex items-end overflow-hidden bg-black lg:min-h-svh lg:items-center ${event.image_url ? "anc-reel" : ""}`}
      >
        {event.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.image_url} alt="" aria-hidden="true" className="anc-stage-light" />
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
          className="anc-stage-shade absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(0,0,0,.18) 0%, rgba(0,0,0,.08) 35%, rgba(0,0,0,.55) 78%, var(--ground) 100%)",
          }}
        />

        <div
          className={`mx-auto grid w-full max-w-6xl gap-7 px-4 pb-12 pt-28 sm:px-8 lg:items-center lg:gap-16 lg:pb-12 ${
            event.image_url ? "lg:grid-cols-[minmax(0,1fr)_auto]" : "pt-40 lg:pt-40"
          }`}
        >
          {event.image_url ? (
            <div className="anc-reel-art lg:order-2">
              <EventPoster src={event.image_url} title={event.title} />
            </div>
          ) : null}
          <div className="anc-stage-text min-w-0">
            {organizerName ? (
              <p className="mb-3 flex items-center gap-2.5 font-mono text-[11px] font-bold text-white/85">
                {event.organizer_logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cleanLogoUrl(event.organizer_logo_url)} alt="" className="anc-brand-logo" />
                ) : null}
                <span className="truncate">Una producción de {organizerName}</span>
              </p>
            ) : null}

            <h1
              className="text-white"
              // El título crece según su palabra más larga, para llenar el espacio sin cortarla.
              style={{ "--chars": Math.max(7, ...event.title.split(/\s+/).map((w) => w.length)) } as CSSProperties}
            >
              {event.title}
            </h1>

            <dl className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <div>
                <dt className="sr-only">Fecha</dt>
                <dd className="text-lg font-bold capitalize text-white sm:text-xl">
                  {weekday} {day} {month}
                  <span className="text-white/90"> · {time}</span>
                </dd>
              </div>
              {event.venue ? (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Lugar</dt>
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/90" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" strokeLinejoin="round" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  <dd className="text-lg font-semibold text-white sm:text-xl">{event.venue}</dd>
                </div>
              ) : null}
            </dl>

            <div id="hero-cta" className="mt-6 flex items-center gap-3 lg:mt-7">
              {salesSuspended ? (
                <p role="status" className="inline-flex min-h-12 items-center rounded-[18px] border border-white/25 bg-white/[.07] px-6 text-sm font-semibold text-white">
                  Ventas no disponibles por ahora
                </p>
              ) : hasTickets ? (
                <a
                  href="#entradas"
                  className="neon neon--lg min-w-0 flex-1 sm:flex-none"
                >
                  Comprar entradas <span aria-hidden="true">→</span>
                </a>
              ) : (
                <p className="inline-flex min-h-12 items-center rounded-[18px] border border-white/20 px-6 text-sm font-semibold text-white/80">
                  Entradas disponibles pronto
                </p>
              )}
            </div>
          </div>

        </div>
      </section>

      {/* ---------- Detalle y compra: a un lado el evento, al otro la entrada. Detrás sigue la luz del flyer ---------- */}
      <div className="anc-buy-sheet anc-on-dark relative z-10">
        {palette ? <span aria-hidden="true" className="anc-edge" /> : null}
        {event.image_url ? (
          <div aria-hidden="true" className="anc-sheet-light">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={event.image_url} alt="" loading="lazy" />
          </div>
        ) : null}
        <div
          className={`relative mx-auto grid w-full gap-12 px-4 pt-9 sm:px-8 lg:pt-16 ${
            event.description ? "max-w-6xl lg:grid-cols-[1fr_28rem] lg:gap-16" : "max-w-xl"
          }`}
        >
          {event.description ? (
            <div className="reveal min-w-0 self-start lg:sticky lg:top-28">
              {/* En el celular la fecha y el lugar ya están justo arriba, en la portada. */}
              <div className="mb-10 hidden items-center gap-7 lg:flex">
                <p className="anc-date-day" aria-hidden="true">{day}</p>
                <div className="min-w-0">
                  <p className="text-2xl font-bold capitalize leading-tight text-white">
                    {weekday} {day} {month}
                  </p>
                  <p className="mt-1 text-lg text-white/80">{time}</p>
                  {event.venue ? <p className="mt-1 text-lg text-white/80">{event.venue}</p> : null}
                </div>
              </div>
              <h2 className="anc-poster-title">El evento</h2>
              {lead ? <p className="mt-5 max-w-[34ch] whitespace-pre-line text-2xl font-semibold leading-snug text-white">{lead}</p> : null}
              {body ? <p className="mt-5 max-w-[60ch] whitespace-pre-line text-lg leading-8 text-white/85">{body}</p> : null}
            </div>
          ) : null}

          <section id="entradas" className="anc-buy-card reveal min-w-0 scroll-mt-24">
            <div className="anc-ticket-head">
              {event.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={event.image_url} alt="" aria-hidden="true" loading="lazy" className="hidden lg:block" />
              ) : null}
              <h2 className="anc-poster-title">Entradas</h2>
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

        {/* Cierre: el nombre y la fecha una última vez, mientras la página toma el color del flyer. */}
        <footer className="anc-outro">
          <p className="anc-poster-title">{event.title}</p>
          <p className="mt-3 text-base font-semibold text-white/85">
            <span className="capitalize">{weekday}</span> {day} {month} · {time}
          </p>
          {event.venue ? <p className="mt-1 text-base text-white/85">{event.venue}</p> : null}
          <Link href="/productores" className="anc-outro-tido">
            <Tido mood="atento" width={30} motion="none" />
            Con TIDO Tickets. Crea tu evento gratis
          </Link>
        </footer>
      </div>

      {hasTickets ? <FloatingAccessButton /> : null}
    </main>
  );
}
