/**
 * Ingreso único de admin (clave + Face ID). Parte PURA y sin dependencias de
 * Next: la usan las acciones del servidor, el proxy y los tests.
 *
 * Dos pases firmados (HMAC-SHA256, cookies httpOnly), ambos atados al usuario:
 *  - "pw": la clave ya se comprobó. Dura 5 min. Solo deja pasar el proxy
 *    mientras se hace el paso del Face ID; NO abre el panel.
 *  - "ok": clave + Face ID comprobados. Abre el panel mientras dure (12 h).
 * La llave se deriva de SUPABASE_SERVICE_ROLE_KEY (solo existe en el servidor).
 */

export const PW_COOKIE = "anc_admin_pw";
export const OK_COOKIE = "anc_admin_ok";
export const PW_TTL_MS = 5 * 60 * 1000;
export const OK_TTL_MS = 12 * 60 * 60 * 1000;

export type IngresoKind = "pw" | "ok";

const encoder = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`anc-admin-ingreso:v1:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message))));
}

/** Compara en tiempo constante (mismo largo o falso). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Crea el pase: "<tipo>.<usuario>.<vence-ms>.<firma>". */
export async function signPass(secret: string, kind: IngresoKind, userId: string, ttlMs: number, now = Date.now()): Promise<string> {
  const body = `${kind}.${userId}.${now + ttlMs}`;
  return `${body}.${await hmac(secret, body)}`;
}

/** ¿El pase es del tipo y usuario pedidos, está firmado y no venció? Cualquier duda: false. */
export async function verifyPass(
  secret: string | null | undefined,
  token: string | null | undefined,
  kind: IngresoKind,
  userId: string | null | undefined,
  now = Date.now(),
): Promise<boolean> {
  if (!secret || !token || !userId) return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [k, uid, exp, sig] = parts;
  if (k !== kind || uid !== userId) return false;
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs <= now) return false;
  const expected = await hmac(secret, `${k}.${uid}.${exp}`);
  return safeEqual(expected, sig);
}

/**
 * ¿La passkey se usó hace poco? Se usa para exigir que el Face ID ocurrió
 * justo ahora y no con una passkey vieja. Sin fecha o fecha ilegible: false.
 */
export function passkeyUsedRecently(
  passkeys: ReadonlyArray<{ last_used_at?: string | null }> | null | undefined,
  now = Date.now(),
  windowMs = 2 * 60 * 1000,
): boolean {
  if (!passkeys) return false;
  return passkeys.some((p) => {
    if (!p.last_used_at) return false;
    const t = Date.parse(p.last_used_at);
    return Number.isFinite(t) && t <= now + 30_000 && now - t <= windowMs;
  });
}

/** Clave mínima para la clave del ingreso único: largo, sin ser el correo. */
export function passwordProblem(password: string, email: string): string | null {
  if (password.length < 12) return "La clave debe tener al menos 12 caracteres.";
  if (password.length > 72) return "La clave no puede pasar de 72 caracteres.";
  if (email && password.toLowerCase().includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length >= 4) {
    return "La clave no puede contener tu correo.";
  }
  return null;
}
