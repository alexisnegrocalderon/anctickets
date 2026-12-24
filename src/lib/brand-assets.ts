import { readFile } from "node:fs/promises";
import path from "node:path";
import { svgDataUri, tidoLogoSvg, tidoSvg, type TidoMood } from "@/lib/tido";

/** Colores de TIDO para las imágenes al compartir (satori no lee variables CSS). */
export const SHARE = { graphite: "#1e1f1d", bone: "#f2f3ef", green: "#8edb3c", ink: "#1c1d1b", muted: "#a9aca4" } as const;

/** El logo completo en claro, para fondos oscuros. */
export function logoImage(height: number): { src: string; width: number; height: number } {
  const { svg, ratio } = tidoLogoSvg({ ink: SHARE.bone, eyes: SHARE.green });
  return { src: svgDataUri(svg), width: Math.round(height * ratio), height };
}

/** Tido con la hoja rellena, para que se lea sobre cualquier afiche. */
export function tidoImage(mood: TidoMood): string {
  return svgDataUri(tidoSvg(mood, { ink: SHARE.bone, eyes: SHARE.green, sheet: SHARE.graphite }));
}

type ShareFont = { name: string; data: ArrayBuffer; weight: 500 | 700 | 800; style: "normal" | "italic" };
let cachedFonts: Promise<ShareFont[]> | null = null;

/** Hanken Grotesk para los textos y Montserrat itálica para el nombre del evento. Licencia OFL. */
export function getShareFonts(): Promise<ShareFont[]> {
  const load = async (file: string) => {
    const b = await readFile(path.join(process.cwd(), "src/assets/fonts", file));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  cachedFonts ??= Promise.all([load("Hanken-Medium.ttf"), load("Hanken-Bold.ttf"), load("Montserrat-ExtraBoldItalic.woff")]).then(
    ([medium, bold, poster]) => [
      { name: "Hanken", data: medium, weight: 500, style: "normal" },
      { name: "Hanken", data: bold, weight: 700, style: "normal" },
      { name: "Poster", data: poster, weight: 800, style: "italic" },
    ],
  );
  return cachedFonts;
}

/**
 * Descarga la imagen de un evento y la devuelve como data URI jpeg recortado a `size` (1200×630 por defecto)
 * (el generador de imágenes no entiende webp/avif). Devuelve null si algo
 * falla o tarda: el afiche usa entonces los colores del tema del evento.
 */
export async function fetchPosterDataUri(
  url: string | null | undefined,
  size: { width: number; height: number } = { width: 1200, height: 630 },
): Promise<string | null> {
  if (!url || !/^https:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());
    if (input.length > 12 * 1024 * 1024) return null;
    const { default: sharp } = await import("sharp");
    const jpeg = await sharp(input).rotate().resize({ width: size.width, height: size.height, fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}
