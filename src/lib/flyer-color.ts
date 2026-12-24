import { contrastRatio, darken, isValidHex, lighten, pickReadableText } from "@/lib/color";
import { TIDO_GREEN } from "@/lib/event-themes";

/** Los colores que toma la página de un evento: relleno de botones, su texto, y el mismo color como letra. */
export interface FlyerPalette {
  accent: string;
  hover: string;
  ink: string;
  /** Como texto o ícono sobre el fondo claro y sobre el oscuro. */
  onLight: string;
  onDark: string;
}

const LIGHT_BG = "#e5e6e2";
const DARK_BG = "#1e1f1d";
const HUE_BINS = 24;

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === rn ? ((gn - bn) / d + 6) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Aclara u oscurece hasta que se lea como texto (4.5:1) sobre `bg`. */
function readableOn(hex: string, bg: string, shift: (hex: string, amount: number) => string): string {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = shift(hex, amount);
    if (contrastRatio(candidate, bg) >= 4.5) return candidate;
  }
  return shift(hex, 1);
}

export function paletteFrom(color: string): FlyerPalette {
  // Un tono intermedio puede quedar justo entre letra blanca y negra: se aclara apenas hasta que se lea.
  let accent = color;
  while (contrastRatio(accent, pickReadableText(accent)) < 4.5) accent = lighten(accent, 0.04);
  const ink = pickReadableText(accent);
  return {
    accent,
    hover: ink === "#0b0b0b" ? lighten(accent, 0.14) : darken(accent, 0.12),
    ink,
    onLight: readableOn(accent, LIGHT_BG, darken),
    onDark: readableOn(accent, DARK_BG, lighten),
  };
}

/**
 * El color más vivo y presente de una imagen (píxeles RGB seguidos), avivado para un botón.
 * Devuelve null si la imagen casi no tiene color (blanco y negro, grises).
 */
export function dominantColor(rgb: Uint8Array): string | null {
  const bins = Array.from({ length: HUE_BINS }, () => ({ weight: 0, x: 0, y: 0, s: 0, l: 0 }));
  let total = 0;
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [h, s, l] = rgbToHsl(rgb[i], rgb[i + 1], rgb[i + 2]);
    // Croma real: el gris, el casi negro y el casi blanco no cuentan aunque su saturación diga otra cosa.
    const chroma = s * (1 - Math.abs(2 * l - 1));
    if (chroma < 0.12) continue;
    const weight = chroma * chroma;
    const bin = bins[Math.floor(h / (360 / HUE_BINS)) % HUE_BINS];
    const rad = (h * Math.PI) / 180;
    bin.weight += weight;
    bin.x += Math.cos(rad) * weight;
    bin.y += Math.sin(rad) * weight;
    bin.s += s * weight;
    bin.l += l * weight;
    total += weight;
  }
  if (total / (rgb.length / 3) < 0.004) return null;

  // Se suman los vecinos: un mismo rosado puede caer partido entre dos tramos.
  const score = (i: number) =>
    bins[i].weight + 0.5 * (bins[(i + 1) % HUE_BINS].weight + bins[(i + HUE_BINS - 1) % HUE_BINS].weight);
  let best = 0;
  for (let i = 1; i < HUE_BINS; i++) if (score(i) > score(best)) best = i;
  const bin = bins[best].weight > 0 ? bins[best] : null;
  if (!bin) return null;

  const hue = ((Math.atan2(bin.y, bin.x) * 180) / Math.PI + 360) % 360;
  const sat = Math.min(0.95, Math.max(0.72, bin.s / bin.weight));
  const light = Math.min(0.68, Math.max(0.56, bin.l / bin.weight));
  return hslToHex(hue, sat, light);
}

/** El color que la productora eligió a mano manda; el verde de fábrica significa "automático". */
export function chosenAccent(theme: string, accentColor: string | null | undefined): string | null {
  if (theme !== "custom" || !accentColor || !isValidHex(accentColor)) return null;
  return accentColor.toLowerCase() === TIDO_GREEN.toLowerCase() ? null : accentColor;
}

/** Solo se leen flyers guardados en nuestro propio almacenamiento: nunca una dirección cualquiera. */
export function isOwnFlyer(url: string, storageOrigin: string | undefined): boolean {
  if (!storageOrigin) return false;
  try {
    const u = new URL(url);
    return u.origin === new URL(storageOrigin).origin && u.pathname.startsWith("/storage/v1/object/public/event-images/");
  } catch {
    return false;
  }
}
