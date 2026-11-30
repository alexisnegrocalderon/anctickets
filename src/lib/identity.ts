/**
 * Identidad de cada entrada (nombre y documento de quien la usa), parte pura.
 * Se comparte entre el servidor, la puerta y los correos.
 */

export const DOCUMENT_LABEL: Record<string, string> = { rut: "RUT", passport: "Pasaporte" };

/** "RUT 12.345.678-5" o "Pasaporte AB123456": lo que se muestra en la puerta. */
export function formatDocument(documentType: string, document: string): string {
  return `${DOCUMENT_LABEL[documentType] ?? documentType} ${document}`;
}

export function fullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

/** Clave de la entrada: igual al trío único con el que approve_order emite los tickets. */
export function attendeeKey(orderId: string, ticketTypeId: string, seq: number): string {
  return `${orderId}:${ticketTypeId}:${seq}`;
}

/** Lo que se escribe al buscar un documento: solo dígitos y letras en mayúscula ("12.345.678-k" -> "12345678K"). */
export function documentSearchKey(term: string): string {
  return term.toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export type AttendeeInfo = {
  name: string;
  /** Con etiqueta, lista para mostrar: "RUT 12.345.678-5". */
  document: string;
};

/* ---------------- Cómo lo muestra la puerta ---------------- */

/** ok = hay documento; missing = la entrada no tiene documento registrado; error = no se pudo consultar; unknown = lista antigua que no trae el dato. */
export type IdentityState = "ok" | "missing" | "error" | "unknown";

export const MISSING_DOCUMENT_WARNING = "SIN DOCUMENTO REGISTRADO";
export const ERROR_DOCUMENT_WARNING = "NO SE PUDO CARGAR EL DOCUMENTO";

/**
 * Qué mostrar en el cartel de la puerta. Siempre deja entrar (la decisión es del
 * staff), pero avisa en grande cuando no hay documento para comparar con el carné.
 */
export function identityDisplay(state: IdentityState, document: string | null | undefined): { document: string | null; warning: string | null } {
  switch (state) {
    case "ok":
      return document ? { document, warning: null } : { document: null, warning: MISSING_DOCUMENT_WARNING };
    case "missing":
      return { document: null, warning: MISSING_DOCUMENT_WARNING };
    case "error":
      return { document: null, warning: ERROR_DOCUMENT_WARNING };
    default:
      return { document: null, warning: null };
  }
}

/** Estado según la fila de la lista sin conexión: texto = hay; null = no registrado; sin la clave = lista antigua. */
export function identityStateFromEntry(d: string | null | undefined): IdentityState {
  if (typeof d === "string" && d.length > 0) return "ok";
  return d === null ? "missing" : "unknown";
}
