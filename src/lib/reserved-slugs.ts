import { slugify } from "./slug";

/**
 * Slugs que chocarían con rutas estáticas de la app (o con rutas que podríamos
 * agregar pronto). El slug de un evento vive en la raíz (`/{slug}`), así que
 * cualquiera de estas palabras taparía una página real.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "api",
  "auth",
  "login",
  "logout",
  "signin",
  "signup",
  "register",
  "dashboard",
  "onboarding",
  "events",
  "evento",
  "eventos",
  "productores",
  "productor",
  "cartelera",
  "compra",
  "acceso-equipo",
  "scan",
  "vender",
  "mis-entradas",
  "tickets",
  "entradas",
  "privacidad",
  "terminos",
  "admin",
  "ayuda",
  "soporte",
  "contacto",
  "checkout",
  "cron",
  "webhooks",
  "static",
  "public",
  "assets",
  "favicon",
  "icon",
  "opengraph-image",
  "robots",
  "robots-txt",
  "sitemap",
  "sitemap-xml",
  "llms-txt",
  "llms",
  "control-de-acceso-qr",
  "vender-entradas-gratis",
  "crear-evento",
  "comparar-ticketeras",
  "_next",
  "anc",
  "tido",
  "pos",
  "stock",
  "control",
  "productos",
  "planes",
  "precios",
  "ancdigital",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}

/** Slug normalizado y seguro: si cae en una palabra reservada se le agrega un sufijo. */
export function safeSlug(input: string, fallback = "evento"): string {
  const base = slugify(input) || fallback;
  return isReservedSlug(base) ? `${base}-evento` : base;
}
