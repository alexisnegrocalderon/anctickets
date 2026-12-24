import sharp from "sharp";
import { isOwnFlyer } from "@/lib/flyer-color";
import { cleanLogo } from "@/lib/logo-clean";

const MAX_BYTES = 6 * 1024 * 1024;

/** El logo de la productora sin fondo y recortado a la marca. Solo lee nuestro almacenamiento. */
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("u") ?? "";
  if (!isOwnFlyer(url, process.env.NEXT_PUBLIC_SUPABASE_URL)) return new Response("No encontrado", { status: 404 });

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "error", cache: "no-store" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("logo no disponible");

    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(720, 720, { fit: "inside", withoutEnlargement: true })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const result = cleanLogo(data, info.width, info.height);

    let image = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
    if (result !== "untouched") image = image.trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 12 });
    const png = await image.resize(480, 480, { fit: "inside", withoutEnlargement: true }).png().toBuffer();

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        // Cada logo subido estrena dirección: se puede guardar para siempre.
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    // Mejor el logo original que ninguno.
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  }
}
