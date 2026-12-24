import { Problem } from "./core";

export function text(value: unknown, label: string, max = 60): string {
  const clean = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!clean) throw new Problem(400, `Falta ${label}`);
  if (clean.length > max) throw new Problem(400, `Usa hasta ${max} letras en ${label}`);
  return clean;
}

const isInt = (value: unknown): value is number => Number.isInteger(value);

export function pesos(value: unknown): number {
  if (!isInt(value) || value < 0 || value > 10_000_000) throw new Problem(400, "El precio va en pesos, sin decimales, hasta $10.000.000");
  return value;
}

/** Null: no se controla. */
export function optionalStock(value: unknown, min = 0): number | null {
  if (value == null) return null;
  if (!isInt(value) || value < min || value > 1_000_000) {
    throw new Problem(400, "El stock va en unidades, sin decimales. Déjalo vacío para no controlarlo.");
  }
  return value;
}

export function percent(value: unknown): number {
  if (!isInt(value) || value < 1 || value > 99) throw new Problem(400, "El descuento va de 1 a 99 por ciento");
  return value;
}

export function clock(value: unknown, label: string): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Problem(400, `Falta ${label}`);
  return value;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
export function id(value: unknown): string {
  if (!isId(value)) throw new Problem(400, "No se encontró lo que buscas");
  return value;
}
export const optionalId = (value: unknown) => (value == null || value === "" ? null : id(value));

export function email(value: unknown): string {
  const clean = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (clean.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Problem(400, "Revisa el correo");
  return clean;
}

export function pin(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) throw new Problem(400, "El PIN son 4 números");
  return value;
}
