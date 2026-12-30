/**
 * Raíz (`/`): la portada de TIDO, siempre, también con la sesión iniciada. Primero las
 * entradas y la barra juntas, después las funciones, el precio y las preguntas.
 * La cartelera se abre con "Eventos" en el encabezado. /productores redirige aquí.
 * Sin cifras ni logos inventados: los datos de los celulares son de un evento de
 * ejemplo y la pantalla de la máquina es la app real. Lo que aún no se puede usar
 * dice "Muy pronto".
 */
import Link from "next/link";
import BenefitCards from "@/components/benefit-cards";
import EventCarousel from "@/components/event-carousel";
import FaqAccordion from "@/components/faq-accordion";
import FeatureMarquee from "@/components/feature-marquee";
import FeatureStage from "@/components/feature-stage";
import FeeCalculator from "@/components/fee-calculator";
import HeroSignup from "@/components/hero-signup";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import ImmersiveFx from "@/components/immersive-fx";
import InstallBar from "@/components/install-bar";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import LiveSalesScreen from "@/components/phone/live-sales";
import Phone from "@/components/phone/phone";
import Till from "@/components/phone/till";
import ProductFamily from "@/components/product-family";
import RevealHeading from "@/components/reveal-heading";
import ScrollReveal from "@/components/scroll-reveal";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import EventsLink from "@/components/doors/events-link";
import PosShowcase from "@/components/pos-showcase";
import Tido from "@/components/tido";
import TidoLogo from "@/components/tido-logo";
import JsonLd from "@/components/json-ld";
import { FAQS } from "@/lib/faqs";
import { SEO_PAGES } from "@/lib/seo-pages";
import { faqJsonLd, softwareJsonLd } from "@/lib/seo";
import { accountLink, ambassadorEntry } from "@/lib/entry-routing";
import { getOrganizerProfile, getSupabase, getVerifiedUser } from "@/lib/auth";
import { getPosAccess } from "@/lib/pos/server";
import { wallNowIso } from "@/lib/event-date";
import { serverClock } from "@/lib/tiers";
import type { Event } from "@/lib/database.types";
import "./panel-theme.css";
import "./public-liquid.css";

export const metadata: Metadata = {
  title: "TIDO: la plataforma para productores de fiestas y eventos",
  description:
    "Vende entradas con código QR, controla la puerta con el celular de tu staff y cobra directo en tu Mercado Pago. Publicar tu evento en TIDO es gratis.",
  alternates: { canonical: "/" },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ref } = await searchParams;
  const forAmbassador = ambassadorEntry(Array.isArray(ref) ? ref[0] : ref);
  if (forAmbassador) redirect(forAmbassador);

  const supabase = await getSupabase();
  const [{ data: events }, user] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .gte("event_date", wallNowIso(serverClock()))
      .order("event_date", { ascending: true })
      .returns<Event[]>(),
    getVerifiedUser(),
  ]);
  const loggedIn = !!user;
  const isProducer = !!user && !!(await getOrganizerProfile(user.id))?.organizer_name;
  const hasCaja = !!user && !isProducer && !!(await getPosAccess().catch(() => null));
  const account = accountLink({ loggedIn, isProducer, hasCaja });

  const proximasFechas = (events ?? []).slice(0, 8);

  return (
    <main className="anc-panel anc-liquid relative isolate min-h-screen overflow-x-clip bg-[var(--anc-bg)] text-white">
      <LiquidWallpaper />
      <JsonLd
        data={[
          softwareJsonLd(),
          faqJsonLd(FAQS),
        ]}
      />
      <ScrollReveal />
      <ImmersiveFx />

      {/* ---------------- NAV: píldora de cristal flotante ---------------- */}
      <header className="hdr glass" data-glow>
        <Link href="/" className="flex min-h-11 items-center" aria-label="TIDO, inicio">
          <TidoLogo size={34} className="text-white" />
        </Link>

        <nav className="hidden items-center gap-7 whitespace-nowrap text-sm font-semibold text-white/70 lg:flex">
          <a href="#productos" className="transition-colors hover:text-white">Productos</a>
          <a href="#crear" className="transition-colors hover:text-white">Cómo funciona</a>
          <a href="#reparto" className="transition-colors hover:text-white">Precio</a>
          <Link href="/planes" className="transition-colors hover:text-white">Planes</Link>
          <a href="#preguntas" className="transition-colors hover:text-white">Preguntas</a>
        </nav>

        <div className="flex items-center gap-1">
          <EventsLink />
          <Link href={account.href} className="hdr-cta" data-glow>
            {loggedIn ? (
              account.label
            ) : (
              <>
                <span className="max-[379px]:hidden">{account.label}</span>
                <span className="min-[380px]:hidden">Entrar</span>
              </>
            )}
          </Link>
        </div>
      </header>

      {/* ---------------- HERO: las entradas y la barra, juntas ---------------- */}
      <section id="hero" className="hero relative isolate overflow-hidden">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-4 px-4 pb-6 pt-24 sm:px-8 md:pt-28 lg:min-h-[88svh] lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:px-12 lg:pb-16">
          <div className="duo lg:order-2">
            <Phone mode="hero" label="Celular con las ventas de entradas de un evento de ejemplo">
              <LiveSalesScreen variant="full" />
            </Phone>
            <Till label="Máquina de cobro con TIDO POS: un pedido de dos mojitos y un gin tonic, y el voucher del pedido 142 saliendo de la impresora" />
          </div>

          <div>
            <div className="mb-3 flex items-center gap-2.5 sm:mb-4">
              <Tido mood="guino" width={58} />
              <p className="glass rounded-2xl px-3.5 py-2 text-sm font-semibold text-white" style={{ ["--gr" as string]: "16px" }}>
                Soy Tido. Te acompaño en toda la fiesta.
              </p>
            </div>
            <h1 className="text-white">
              Vende la entrada. <span className="block text-[var(--anc-accent)]">Cobra la barra.</span>
            </h1>
            <p className="mt-3 max-w-[46ch] text-base leading-7 text-white/85 sm:mt-4 sm:text-lg">
              Entradas con QR, control en la puerta y el dinero directo en tu Mercado Pago. Y muy pronto, la caja y el
              stock de tu barra en la misma cuenta.
            </p>

            <div id="hero-cta" className="mt-5 flex w-full max-w-sm scroll-mt-24 flex-col gap-3 sm:mt-6 sm:max-w-xl sm:flex-row">
              <div className="w-full sm:flex-1">
                <HeroSignup compact loggedIn={loggedIn} />
              </div>
              <InstallAppButton variant="soft" className="w-full sm:flex-1" />
            </div>
            <p className="mt-3 text-sm text-white/70">Publicar es gratis. Entras con Google, sin tarjeta de crédito.</p>
          </div>
        </div>
      </section>

      <FeatureMarquee />
      <BenefitCards />
      <ProductFamily />
      <PosShowcase />

      {/* ---------------- FUNCIONES: celular sticky ---------------- */}
      <FeatureStage />

      {/* ---------------- REPARTO / PRECIO ---------------- */}
      <section id="reparto" className="relative z-[1] px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-mono text-xs font-black text-[var(--anc-accent)]">
            Precio, sin letra chica
          </p>
          <RevealHeading
            className="mt-3 text-[clamp(2.4rem,6vw,4.2rem)] leading-[.98] text-white"
            parts={[{ t: "Así se reparte cada entrada que vendes." }]}
          />
          <p className="mx-auto mt-5 max-w-[56ch] text-base leading-7 text-[var(--anc-muted-text)]">
            Prueba con el precio real de tu entrada. El 100% de lo que publicas cae en tu cuenta;
            el cargo de servicio lo paga quien compra.
          </p>
        </div>
        <div className="reveal mx-auto mt-7 max-w-2xl sm:mt-10">
          <FeeCalculator />
        </div>
      </section>

      {/* ---------------- CARRUSEL DE FECHAS ---------------- */}
      {proximasFechas.length > 0 ? (
        <section className="relative z-[1] py-10 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
            <RevealHeading
              className="text-[clamp(2.4rem,6vw,4.2rem)] leading-[.98] text-white"
              parts={[{ t: "Fechas publicadas con TIDO." }]}
            />
          </div>
          <div className="mt-8 pl-4 sm:pl-8 lg:pl-12">
            <EventCarousel events={proximasFechas} />
          </div>
        </section>
      ) : null}

      {/* ---------------- FAQ ---------------- */}
      <section id="preguntas" className="relative z-[1] px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end justify-between gap-3">
            <p className="font-mono text-xs font-black text-[var(--anc-accent)]">
              Preguntas frecuentes
            </p>
            <Tido mood="piensa" width={84} className="-mb-1" />
          </div>
          <RevealHeading
            className="mt-3 text-[clamp(2.4rem,6vw,4.2rem)] leading-[.98] text-white"
            parts={[{ t: "Lo que preguntan antes de publicar." }]}
          />
          <div className="mt-8">
            <FaqAccordion />
          </div>
        </div>
      </section>

      {/* ---------------- CIERRE ---------------- */}
      <section id="cierre" className="relative z-[1] px-4 pb-10 sm:px-8 sm:pb-14 lg:px-12 lg:pb-24">
        <div className="mx-auto -mb-6 flex max-w-5xl justify-center sm:-mb-8">
          <Tido mood="feliz" width={150} className="relative z-[2]" />
        </div>
        <div className="reveal glass relative mx-auto max-w-5xl px-6 py-10 text-center sm:px-16 sm:py-20" style={{ ["--gr" as string]: "32px" }} data-glow>
          <RevealHeading
            className="text-[clamp(2.8rem,8vw,5.5rem)] leading-[.95] text-white"
            parts={[{ t: "Publica tu evento hoy." }]}
          />
          <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3">
            <HeroSignup compact loggedIn={loggedIn} />
            <InstallAppButton variant="soft" className="w-full" />
          </div>
        </div>
      </section>

      <footer className="relative z-[1] px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 border-t border-[var(--anc-border)] pt-8 text-sm text-[var(--anc-muted-text)] sm:flex-row sm:items-center sm:justify-between">
          <p className="shrink-0 whitespace-nowrap">
            TIDO · Chile ·{" "}
            <a href="https://www.ancdigital.cl" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center hover:text-white">
              Powered by ANC
            </a>
          </p>
          <nav className="flex flex-wrap gap-x-5">
            <Link href="/planes" className="inline-flex min-h-11 items-center hover:text-white">
              Planes
            </Link>
            {SEO_PAGES.map((p) => (
              <Link key={p.path} href={p.path} className="inline-flex min-h-11 items-center hover:text-white">
                {p.label}
              </Link>
            ))}
            <Link href="/privacidad" className="inline-flex min-h-11 items-center underline decoration-[var(--anc-accent)] decoration-2 underline-offset-4 hover:text-white">
              Privacidad
            </Link>
            <Link href="/terminos" className="inline-flex min-h-11 items-center underline decoration-[var(--anc-accent)] decoration-2 underline-offset-4 hover:text-white">
              Términos
            </Link>
          </nav>
          <p className="max-w-md text-xs leading-5 sm:text-right">
            TIDO no cobra comisión de plataforma al organizador. El comprador paga un cargo por
            servicio del 10%, del que se descuenta el procesamiento de Mercado Pago.
          </p>
        </div>
      </footer>

      <InstallBar loggedIn={loggedIn} />
    </main>
  );
}
