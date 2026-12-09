import type { User } from "@supabase/supabase-js";

/**
 * Parte PURA del acceso de administración (sin next/headers ni red): la usan
 * admin.ts, el proxy y los tests. Reglas de quién es admin y cómo inició sesión.
 */

/** Parsea la lista de correos: minúsculas, sin espacios, sin vacíos ni repetidos. */
export function parseAdminEmails(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}

/** Correos admin leídos de ADMIN_EMAILS en el momento de la llamada. */
export function getAdminEmails(): string[] {
  return parseAdminEmails(process.env.ADMIN_EMAILS);
}

/** ¿Está este correo en la lista? Sin correo o lista vacía: false. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

export type VerifiableUser = Pick<User, "email" | "email_confirmed_at" | "app_metadata" | "identities">;

/** Correo verificado: confirmado en Auth, o cuenta de Google (Google ya lo verificó). */
export function hasVerifiedEmail(user: Partial<VerifiableUser> | null | undefined): boolean {
  if (!user) return false;
  if (user.email_confirmed_at) return true;
  const meta = user.app_metadata as { provider?: unknown; providers?: unknown } | undefined;
  if (meta?.provider === "google") return true;
  if (Array.isArray(meta?.providers) && meta.providers.includes("google")) return true;
  return false;
}

/** Decisión pura: ¿este usuario ya verificado por Auth es admin? */
export function isAdminUser(user: Partial<VerifiableUser> | null | undefined): boolean {
  return !!user && hasVerifiedEmail(user) && isAdminEmail(user.email);
}

export type AdminAccessDecision = "allow" | "deny";

/**
 * Decisión PURA de acceso al PANEL DE ADMINISTRACIÓN (/admin).
 * Solo se entra por el ingreso único (clave + Face ID): hace falta el pase "ok"
 * vigente de este usuario. Google y clave + código ya NO abren /admin.
 */
export function decideAdminAccess(input: {
  isAdmin: boolean;
  /** Ya no deciden el acceso a /admin (se conservan por compatibilidad con quien llama). */
  amrMethods?: readonly string[] | null | undefined;
  aal?: string | null | undefined;
  /** Pase "ok" del ingreso único (clave + Face ID) vigente y de este usuario. */
  ingresoUnico?: boolean;
}): AdminAccessDecision {
  return input.isAdmin && input.ingresoUnico === true ? "allow" : "deny";
}

/**
 * Sesión "normal" de un correo admin, la que sigue permitida para usar el panel de
 * la productora: Google (amr oauth) o clave + código (aal2). NO abre /admin.
 */
export function isStandardSession(input: {
  amrMethods: readonly string[] | null | undefined;
  aal: string | null | undefined;
}): boolean {
  return !!input.amrMethods?.includes("oauth") || input.aal === "aal2";
}

/**
 * Seguro de defensa en profundidad: ¿es una sesión de un correo admin que NO
 * es Google, ni aal2, ni parte del ingreso único (clave sola)? Si aparece se cierra.
 * Los no admin nunca caen aquí. Esto protege las sesiones; el acceso a /admin lo
 * decide decideAdminAccess.
 */
export function isWeakAdminSession(input: {
  email: string | null | undefined;
  amrMethods: readonly string[] | null | undefined;
  aal: string | null | undefined;
  /** Hay un pase del ingreso único vigente de este usuario (paso "pw" en curso o "ok" completo). */
  pasoIngresoUnico?: boolean;
}): boolean {
  if (!isAdminEmail(input.email)) return false;
  if (input.pasoIngresoUnico) return false;
  return !isStandardSession({ amrMethods: input.amrMethods, aal: input.aal });
}

/** Nombres de método del claim amr (acepta strings RFC-8176 u objetos { method }). */
export function extractAmrMethods(amr: unknown): string[] {
  if (!Array.isArray(amr)) return [];
  const methods: string[] = [];
  for (const entry of amr) {
    if (typeof entry === "string") methods.push(entry);
    else if (entry && typeof entry === "object" && typeof (entry as { method?: unknown }).method === "string") {
      methods.push((entry as { method: string }).method);
    }
  }
  return methods;
}

