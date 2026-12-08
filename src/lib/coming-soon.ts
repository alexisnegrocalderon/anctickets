/**
 * Funciones que todavía no están a la venta. Se muestran como "Próximamente" con
 * un botón "Avísame". A propósito NO llevan precio: mientras no se puedan pagar,
 * no se promete ninguno. Las claves son las mismas que acepta la tabla
 * `feature_interest` (migración 0018).
 */
export const COMING_SOON_FEATURES = [
  {
    id: "barra",
    title: "Barra",
    blurb: "Tus productos, combos y stock, listos para vender en la barra del evento.",
  },
  {
    id: "caja",
    title: "Caja en tu celular",
    blurb: "Cobra en la barra con el celular y las máquinas de Mercado Pago, con cierre de caja.",
  },
  {
    id: "sitio",
    title: "Sitio web propio",
    blurb: "Tu página de eventos con tu marca y tu dominio, con ANC detrás.",
  },
  {
    id: "smart",
    title: "Smart App en la máquina",
    blurb: "La caja completa dentro de la máquina Point Smart, con voucher y boleta impresos.",
  },
] as const;

export type FeatureId = (typeof COMING_SOON_FEATURES)[number]["id"];

export const FEATURE_IDS: readonly FeatureId[] = COMING_SOON_FEATURES.map((f) => f.id);

export function isFeatureId(value: unknown): value is FeatureId {
  return typeof value === "string" && (FEATURE_IDS as readonly string[]).includes(value);
}

export function featureTitle(id: string): string {
  return COMING_SOON_FEATURES.find((f) => f.id === id)?.title ?? id;
}
