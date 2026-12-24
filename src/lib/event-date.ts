import { chileLocalToIso, isoToChileInput } from "@/lib/datetime";

/**
 * Fecha del evento tal como la muestra la página pública. El evento guarda la
 * hora "de pared" que ingresó la productora como si fuera UTC, y TODAS las
 * pantallas la formatean sin zona explícita con estas mismas llamadas. El correo
 * usa este helper para decir exactamente lo mismo que la página. No "corregir"
 * la zona horaria aquí.
 */
export function eventDateParts(iso: string) {
  const date = new Date(iso);
  const weekday = date.toLocaleDateString("es-CL", { weekday: "long" });
  const day = date.toLocaleDateString("es-CL", { day: "2-digit" });
  const month = date.toLocaleDateString("es-CL", { month: "short" }).replace(".", "").toUpperCase();
  const time = date.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return { weekday, day, month, time };
}

/** "viernes 12 DIC · 22:00" — misma información que el hero de la página. */
export function formatEventWhen(iso: string): string {
  if (Number.isNaN(new Date(iso).getTime())) return "";
  const { weekday, day, month, time } = eventDateParts(iso);
  return `${weekday} ${day} ${month} · ${time}`;
}

/**
 * El instante real de un evento. Úsalo para todo lo que compara con "ahora" o muestra la
 * hora con zona de Chile (cartelera, cuenta regresiva, imágenes al compartir, Google).
 * Si no se puede leer, devuelve lo mismo.
 */
export function eventInstant(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return chileLocalToIso(d.toISOString().slice(0, 16)) ?? iso;
}

/** "Ahora" en la misma escala en que se guarda `event_date`, para filtrar en la base. */
export function wallNowIso(now: number): string {
  return `${isoToChileInput(new Date(now).toISOString())}:00.000Z`;
}
