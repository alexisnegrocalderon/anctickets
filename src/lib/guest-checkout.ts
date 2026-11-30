/**
 * Reglas de la compra directa (sin cuenta). Lógica pura: el checkout la usa para
 * decidir quién puede comprar y el panel para explicar cada opción a la productora.
 */

export type CheckoutMode = "login" | "guest";

/** Compras sin terminar que se permiten por correo a la vez (frena reservas basura). */
export const MAX_PENDING_PER_EMAIL = 3;

/** Cualquier valor raro (o columna aún inexistente) cuenta como "con cuenta de Google". */
export function parseCheckoutMode(value: unknown): CheckoutMode {
  return value === "guest" ? "guest" : "login";
}

export type BuyerAccess = { ok: true; as: "user" | "guest" } | { ok: false; status: 401 | 429; error: string };

export const LOGIN_REQUIRED = "Debes iniciar sesión";

/**
 * ¿Puede seguir esta persona con la compra?
 *  - Con sesión: siempre, como hasta hoy.
 *  - Sin sesión: solo si manda sus datos, la productora activó la compra directa,
 *    la compra NO es gratis (las gratis piden Google) y no tiene demasiadas
 *    compras sin terminar con ese correo.
 */
export function decideBuyerAccess(i: {
  loggedIn: boolean;
  hasGuestPayload: boolean;
  mode: CheckoutMode;
  isFree: boolean;
  pendingForEmail: number;
}): BuyerAccess {
  if (i.loggedIn) return { ok: true, as: "user" };
  if (!i.hasGuestPayload || i.mode !== "guest") return { ok: false, status: 401, error: LOGIN_REQUIRED };
  if (i.isFree) {
    return { ok: false, status: 401, error: "Las entradas gratis se reservan entrando con Google." };
  }
  if (i.pendingForEmail >= MAX_PENDING_PER_EMAIL) {
    return {
      ok: false,
      status: 429,
      error: "Ya tienes compras sin terminar con este correo. Termínalas o espera unos minutos para intentar de nuevo.",
    };
  }
  return { ok: true, as: "guest" };
}

/**
 * Características de cada opción, tal como se las muestra a la productora en su
 * cuenta. Un solo lugar para que el texto no se desordene entre pantallas.
 */
export const CHECKOUT_MODE_INFO: Record<
  CheckoutMode,
  { title: string; summary: string; pros: string[]; cons: string[] }
> = {
  login: {
    title: "Con cuenta de Google",
    summary: "Tu público entra con Google antes de pagar. Es como funciona hoy.",
    pros: [
      "El correo de quien compra está verificado por Google.",
      "Sus entradas quedan en “Mis entradas”, en cualquier dispositivo.",
      "Recuperar una entrada perdida es fácil: entra de nuevo con Google.",
      "Casi no hay reservas basura: apartar entradas exige una cuenta.",
    ],
    cons: [
      "Es un paso más antes de pagar: algunas personas abandonan ahí.",
      "Obliga a tener una cuenta de Google.",
    ],
  },
  guest: {
    title: "Directo, sin cuenta",
    summary: "Tu público compra sin iniciar sesión: pone sus datos y paga con Mercado Pago.",
    pros: [
      "Menos pasos: más compras sobre todo a último minuto y desde el celular.",
      "No necesita cuenta de Google.",
      "Te quedan nombre, apellido y RUT o pasaporte de cada comprador.",
      "Ve sus entradas apenas paga, en una página segura, y le llegan por correo.",
    ],
    cons: [
      "El correo no está verificado: si lo escribe mal, las entradas llegan a otra persona (la página al pagar sirve de respaldo).",
      "“Mis entradas” solo aparece si después entra con Google con ese mismo correo.",
      "Hay más riesgo de reservas basura. Para frenarlo, cada correo puede tener hasta 3 compras sin terminar, y cada reserva vence a los 20 minutos.",
      "Las entradas gratis siguen pidiendo Google, para evitar inscripciones falsas.",
      "Se guardan datos personales (RUT o pasaporte): son tu responsabilidad y la de ANC. Úsalos solo para identificar a quien llega al acceso.",
    ],
  },
};
