/**
 * Identidad de quien compra y de cada asistente: nombre, apellido y RUT (con
 * formato y dígito verificador) o pasaporte. En la puerta ese documento se
 * compara con el carné, así que se pide a TODOS (con o sin cuenta de Google,
 * de pago o gratis) y por CADA entrada. Quien compra además deja su correo (de
 * su cuenta, o escrito si compra sin cuenta) y un WhatsApp opcional.
 * Lógica pura: la usan el formulario (formato y avisos al tiro) y el servidor
 * (que vuelve a validar todo: nunca se confía en lo que manda el navegador).
 */

export type DocumentType = "rut" | "passport";

/** Quién es: lo que se compara con el carné en la puerta. */
export type Identity = {
  firstName: string;
  lastName: string;
  documentType: DocumentType;
  /** RUT con puntos y guion ("12.345.678-5") o pasaporte en mayúsculas. */
  document: string;
};

/** Quien compra: su identidad más el correo y un WhatsApp opcional. */
export type GuestBuyer = Identity & {
  /** Correo en minúsculas. */
  email: string;
  /** WhatsApp con "+" y código de país, o null si no lo puso. */
  phone: string | null;
};

export type GuestField = "firstName" | "lastName" | "document" | "email" | "phone";
export type GuestResult = { ok: true; value: GuestBuyer } | { ok: false; error: string; field: GuestField };

/* ---------------- RUT ---------------- */

/** Deja solo dígitos y la K final (sin puntos, guion ni espacios). */
export function cleanRut(raw: string): string {
  const c = raw.replace(/[^0-9kK]/g, "").toUpperCase();
  if (c.length <= 1) return c.replace(/K/g, "");
  return c.slice(0, -1).replace(/\D/g, "") + c.slice(-1);
}

/** Da formato mientras se escribe: "123456785" -> "12.345.678-5". */
export function formatRut(raw: string): string {
  const c = cleanRut(raw).slice(0, 9);
  if (c.length <= 1) return c;
  const body = c.slice(0, -1);
  const dv = c.slice(-1);
  return `${body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;
}

/** Dígito verificador (módulo 11) de la parte numérica del RUT. */
export function rutCheckDigit(body: string): string {
  let sum = 0;
  let mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const dv = 11 - (sum % 11);
  return dv === 11 ? "0" : dv === 10 ? "K" : String(dv);
}

/** RUT chileno válido: 7 u 8 dígitos y dígito verificador correcto. */
export function isValidRut(raw: string): boolean {
  const c = cleanRut(raw);
  if (c.length < 8 || c.length > 9) return false;
  const body = c.slice(0, -1);
  if (!/^\d{7,8}$/.test(body)) return false;
  return rutCheckDigit(body) === c.slice(-1);
}

/* ---------------- Pasaporte ---------------- */

/** Pasaporte: 5 a 20 letras o números, en mayúsculas y sin espacios ni guiones. */
export function normalizePassport(raw: string): string | null {
  const c = raw.replace(/[\s.-]/g, "").toUpperCase();
  return /^[A-Z0-9]{5,20}$/.test(c) ? c : null;
}

/* ---------------- WhatsApp ---------------- */

/**
 * Normaliza un teléfono a "+<código><número>". Un número chileno de celular
 * (9 dígitos que parten en 9) recibe el +56. Cualquier otro debe traer su código
 * de país. Devuelve null si no parece un teléfono (8 a 15 dígitos).
 */
export function normalizePhone(raw: string): string | null {
  const t = raw.trim();
  const digits = t.replace(/\D/g, "");
  if (digits.length === 0) return null;
  if (/^9\d{8}$/.test(digits)) return `+56${digits}`;
  if (/^569\d{8}$/.test(digits)) return `+${digits}`;
  if (t.startsWith("+") || t.startsWith("00")) {
    const d = t.startsWith("00") ? digits.slice(2) : digits;
    return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  }
  return null;
}

/* ---------------- Nombre y correo ---------------- */

/** Nombre o apellido: letras (con tildes), espacios, guion, apóstrofe y punto; 2 a 60 caracteres. */
export function cleanPersonName(raw: string): string | null {
  const v = raw.replace(/\s+/g, " ").trim();
  if (v.length < 2 || v.length > 60) return null;
  return /^[\p{L}][\p{L}\p{M}' .-]*$/u.test(v) ? v : null;
}

export function cleanEmail(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  if (v.length > 254) return null;
  return /^[^\s@<>"',;:\\()[\]]+@[^\s@<>"',;:\\()[\]]+\.[^\s@<>"',;:\\()[\]]{2,}$/.test(v) ? v : null;
}

/* ---------------- Validación completa ---------------- */

const fail = (field: GuestField, error: string): GuestResult => ({ ok: false, field, error });
const str = (v: unknown) => (typeof v === "string" ? v : "");
const asRecord = (input: unknown) => (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

export type IdentityResult = { ok: true; value: Identity } | { ok: false; error: string; field: "firstName" | "lastName" | "document" };

/** Valida y normaliza nombre, apellido y documento. Los mensajes se muestran tal cual. */
export function validateIdentity(input: unknown): IdentityResult {
  const i = asRecord(input);

  const firstName = cleanPersonName(str(i.firstName));
  if (!firstName) return { ok: false, field: "firstName", error: "Escribe el nombre (solo letras)." };

  const lastName = cleanPersonName(str(i.lastName));
  if (!lastName) return { ok: false, field: "lastName", error: "Escribe el apellido (solo letras)." };

  const documentType: DocumentType = i.documentType === "passport" ? "passport" : "rut";
  let document: string;
  if (documentType === "rut") {
    if (!isValidRut(str(i.document))) return { ok: false, field: "document", error: "Revisa el RUT: no es válido." };
    document = formatRut(str(i.document));
  } else {
    const p = normalizePassport(str(i.document));
    if (!p) return { ok: false, field: "document", error: "Revisa el pasaporte: usa de 5 a 20 letras o números." };
    document = p;
  }

  return { ok: true, value: { firstName, lastName, documentType, document } };
}

/**
 * Valida a quien compra. Con sesión, el correo es el de su cuenta (`sessionEmail`)
 * y no se pide; sin sesión debe escribirlo.
 */
export function validateBuyer(input: unknown, sessionEmail?: string | null): GuestResult {
  const i = asRecord(input);

  const identity = validateIdentity(i);
  if (!identity.ok) return fail(identity.field, identity.error);

  let email: string | null;
  if (sessionEmail) {
    email = cleanEmail(sessionEmail) ?? sessionEmail.trim().toLowerCase();
  } else {
    email = cleanEmail(str(i.email));
    if (!email) return fail("email", "Escribe un correo válido: ahí enviamos tus entradas.");
  }

  const phoneRaw = str(i.phone).trim();
  let phone: string | null = null;
  if (phoneRaw) {
    phone = normalizePhone(phoneRaw);
    if (!phone) return fail("phone", "Revisa tu WhatsApp: si no es de Chile, empieza con + y el código de tu país.");
  }

  return { ok: true, value: { ...identity.value, email, phone } };
}

/** Compra sin cuenta: el correo hay que escribirlo. */
export function validateGuestBuyer(input: unknown): GuestResult {
  return validateBuyer(input, null);
}

/* ---------------- Una identidad por entrada ---------------- */

/** Una entrada de la compra: el tipo y su número dentro de ese tipo (igual que al emitirla). */
export type EntryKey = { ticketTypeId: string; seq: number };
export type Attendee = Identity & EntryKey;

export const entryId = (e: EntryKey) => `${e.ticketTypeId}:${e.seq}`;

/** Todas las entradas que emite una compra, en el orden de sus líneas: 1..cantidad por cada tipo. */
export function expectedEntries(lines: { ticketTypeId: string; quantity: number }[]): EntryKey[] {
  const out: EntryKey[] = [];
  for (const l of lines) for (let seq = 1; seq <= l.quantity; seq++) out.push({ ticketTypeId: l.ticketTypeId, seq });
  return out;
}

export type AttendeesResult =
  | { ok: true; value: Attendee[] }
  | { ok: false; error: string; /** Entrada con el problema (ver `entryId`), si es de una en particular. */ entry?: string; field?: "firstName" | "lastName" | "document" };

/**
 * Valida los datos de CADA entrada de la compra: ni una de menos ni una de más, cada
 * una con identidad válida, y ningún documento repetido (cada persona entra una vez).
 */
export function validateAttendees(input: unknown, expected: EntryKey[]): AttendeesResult {
  if (!Array.isArray(input)) return { ok: false, error: "Faltan los datos de las entradas." };
  if (input.length !== expected.length) {
    return { ok: false, error: `Completa los datos de las ${expected.length} entradas.` };
  }

  const byId = new Map<string, Record<string, unknown>>();
  for (const raw of input) {
    const r = asRecord(raw);
    const seq = typeof r.seq === "number" && Number.isInteger(r.seq) ? r.seq : NaN;
    const id = `${str(r.ticketTypeId)}:${seq}`;
    if (byId.has(id)) return { ok: false, error: "Hay datos de una entrada repetidos. Recarga la página e inténtalo de nuevo." };
    byId.set(id, r);
  }

  const result: Attendee[] = [];
  const seenDocs = new Map<string, number>();
  for (let n = 0; n < expected.length; n++) {
    const e = expected[n];
    const id = entryId(e);
    const raw = byId.get(id);
    if (!raw) return { ok: false, entry: id, error: `Faltan los datos de la entrada ${n + 1}.` };

    const identity = validateIdentity(raw);
    if (!identity.ok) {
      return { ok: false, entry: id, field: identity.field, error: `Entrada ${n + 1}: ${identity.error.charAt(0).toLowerCase()}${identity.error.slice(1)}` };
    }

    const docKey = identity.value.document;
    const previous = seenDocs.get(docKey);
    if (previous !== undefined) {
      return {
        ok: false,
        entry: id,
        field: "document",
        error: `El documento de la entrada ${n + 1} es el mismo que el de la entrada ${previous + 1}. Cada persona necesita su entrada con su propio documento.`,
      };
    }
    seenDocs.set(docKey, n);
    result.push({ ...identity.value, ticketTypeId: e.ticketTypeId, seq: e.seq });
  }
  return { ok: true, value: result };
}

/* ---------------- Una sola casilla: "Nombre y apellido" ---------------- */

/**
 * Parte "María José Pérez Soto" en nombre ("María") y apellido ("José Pérez Soto"). No hay forma
 * confiable de saber dónde termina el nombre, y no hace falta: se muestra siempre unido, igual
 * que se escribió. Lo importante es que haya AL MENOS DOS palabras (nombre y apellido).
 */
export function splitFullName(raw: string): { firstName: string; lastName: string } | null {
  const words = raw.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length < 2) return null;
  const firstName = cleanPersonName(words[0]);
  const lastName = cleanPersonName(words.slice(1).join(" "));
  return firstName && lastName ? { firstName, lastName } : null;
}

export const FULL_NAME_ERROR = "Escribe nombre y apellido.";

export type FullIdentityInput = { fullName: string; documentType: DocumentType; document: string };
export type FullIdentityResult =
  | { ok: true; value: Identity }
  | { ok: false; field: "fullName" | "document"; error: string };

/** Valida lo que la persona escribe en pantalla (nombre y apellido en una sola casilla + documento). */
export function validateFullIdentity(input: FullIdentityInput): FullIdentityResult {
  const parts = splitFullName(input.fullName);
  if (!parts) return { ok: false, field: "fullName", error: FULL_NAME_ERROR };
  const r = validateIdentity({ ...parts, documentType: input.documentType, document: input.document });
  if (!r.ok) {
    return r.field === "document"
      ? { ok: false, field: "document", error: r.error }
      : { ok: false, field: "fullName", error: FULL_NAME_ERROR };
  }
  return { ok: true, value: r.value };
}
