import "server-only";
import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { chosenAccent, dominantColor, isOwnFlyer, paletteFrom, type FlyerPalette } from "@/lib/flyer-color";

const MAX_BYTES = 6 * 1024 * 1024;

export async function colorOfImage(image: Buffer): Promise<string | null> {
  const pixels = await sharp(image, { limitInputPixels: 60_000_000 })
    .resize(72, 72, { fit: "inside" })
    .flatten({ background: "#000" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return pixels.info.channels === 3 ? dominantColor(pixels.data) : null;
}

/** Se calcula una vez por flyer: cada subida estrena dirección, así que nunca queda un color viejo. */
const cachedFlyerColor = unstable_cache(
  async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500), redirect: "error", cache: "no-store" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("flyer no disponible");
    return colorOfImage(Buffer.from(await res.arrayBuffer()));
  },
  ["flyer-color-v1"],
);

/** Colores de la página del evento. Sin flyer o si algo falla: null, y queda el verde de TIDO. */
export async function eventPalette(event: {
  image_url: string | null;
  theme: string;
  accent_color: string | null;
}): Promise<FlyerPalette | null> {
  const chosen = chosenAccent(event.theme, event.accent_color);
  if (chosen) return paletteFrom(chosen);
  if (!event.image_url || !isOwnFlyer(event.image_url, process.env.NEXT_PUBLIC_SUPABASE_URL)) return null;
  try {
    const color = await cachedFlyerColor(event.image_url);
    return color ? paletteFrom(color) : null;
  } catch {
    return null;
  }
}
