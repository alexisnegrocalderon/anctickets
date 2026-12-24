/**
 * SEO y AEO: construye los datos estructurados (schema.org) del sitio.
 * Todo son funciones puras: reciben datos y devuelven objetos, así se prueban sin servidor.
 */
import { eventInstant } from "@/lib/event-date";
import { siteUrl } from "@/lib/site";
import type { Faq } from "@/lib/faqs";

export const SITE_NAME = "TIDO Tickets";

/** URL absoluta de una ruta del sitio. */
export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export function organizationJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icons/apple-touch-icon.png"),
    areaServed: { "@type": "Country", name: "Chile" },
    availableLanguage: "es",
  };
}

export function websiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    inLanguage: "es-CL",
    publisher: { "@id": absoluteUrl("/#organization") },
  };
}

/** TIDO Tickets como aplicación, con precio 0 para la productora. */
export function softwareJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": absoluteUrl("/#software"),
    name: SITE_NAME,
    url: absoluteUrl("/productores"),
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Android, iOS",
    inLanguage: "es-CL",
    description:
      "Ticketera para productoras de eventos en Chile: venta de entradas con código QR, control de acceso desde el celular y pago directo a tu cuenta de Mercado Pago. Publicar es gratis.",
    featureList: [
      "Venta de entradas online con código QR único",
      "Control de acceso escaneando desde el celular del staff",
      "Pago directo a tu cuenta de Mercado Pago",
      "Crear un evento en 2 minutos desde el celular",
      "Nombre y RUT o pasaporte por entrada, verificable en la puerta",
    ],
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "CLP",
      description: "Gratis para la productora. El cargo de servicio del 10% lo paga quien compra la entrada.",
    },
    provider: { "@id": absoluteUrl("/#organization") },
  };
}

export function faqJsonLd(faqs: readonly Faq[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function breadcrumbJsonLd(items: readonly { name: string; path: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}

type EventLike = {
  title: string;
  slug: string;
  description: string | null;
  venue: string | null;
  event_date: string;
  image_url: string | null;
};
type TierLike = { base_price: number; quantity: number; sold_count: number; reserved_count: number; paused: boolean };

/** Evento publicado, para Google Eventos. Sin lugar o sin fecha válida no se declara (Google lo rechaza). */
export function eventJsonLd(
  event: EventLike,
  tiers: readonly TierLike[],
  organizerName: string | null,
  salesSuspended = false,
): Record<string, unknown> | null {
  const start = new Date(eventInstant(event.event_date));
  if (Number.isNaN(start.getTime()) || !event.venue) return null;
  const url = absoluteUrl(`/${event.slug}`);
  const available = (t: TierLike) => !t.paused && t.quantity - t.sold_count - t.reserved_count > 0;
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    startDate: start.toISOString(),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: event.venue,
      address: { "@type": "PostalAddress", streetAddress: event.venue, addressCountry: "CL" },
    },
    ...(event.image_url ? { image: [event.image_url] } : {}),
    ...(event.description ? { description: event.description.slice(0, 300) } : {}),
    ...(organizerName ? { organizer: { "@type": "Organization", name: organizerName } } : {}),
    url,
    offers: tiers.map((t) => ({
      "@type": "Offer",
      url,
      price: String(t.base_price),
      priceCurrency: "CLP",
      availability:
        !salesSuspended && available(t) ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
    })),
  };
}
