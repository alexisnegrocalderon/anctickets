/**
 * Entrada a tido.cl. La raíz (`/`) es siempre la portada, con o sin sesión iniciada:
 * nadie sale de ahí sin tocar algo. La única excepción es el enlace de un embajador
 * (`/?ref=…`), que existe para vender entradas y sigue a la cartelera con su código.
 */

/** Mismo formato que acepta el proxy para la cookie de embajador. */
const REF_RE = /^[A-Za-z0-9_-]{3,32}$/;

export function ambassadorEntry(ref: string | null | undefined): string | null {
  const code = ref?.trim();
  return code && REF_RE.test(code) ? `/eventos?ref=${encodeURIComponent(code)}` : null;
}

export type Visitor = { loggedIn: boolean; isProducer: boolean; hasCaja: boolean };

/** Botón de cuenta de la portada: cada quien va a lo suyo. */
export function accountLink({ loggedIn, isProducer, hasCaja }: Visitor): { href: string; label: string } {
  if (!loggedIn) return { href: "/login", label: "Ya tengo cuenta" };
  if (isProducer || hasCaja) return { href: "/dashboard", label: "Mi panel" };
  return { href: "/mis-entradas", label: "Mis entradas" };
}
