// Dibuja los íconos y las imágenes de Tido para los correos a partir de src/lib/tido.ts. Uso: node scripts/tido-assets.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { TIDO_BARS_SMALL, TIDO_MOODS, TIDO_PAPER_SMALL, tidoSvg } from "../src/lib/tido.ts";

const BONE = "#F2F3EF", GRAPHITE = "#1E1F1D", GREEN = "#8EDB3C";
const mark = (ink, bars) =>
  `<path d="${TIDO_PAPER_SMALL}" fill="none" stroke="${ink}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="${TIDO_BARS_SMALL}" fill="${bars}" stroke="${bars}" stroke-width="3" stroke-linejoin="round"/>`;
/** `part`: cuánto del ícono ocupa el isotipo. `radius` en % para el ícono suelto; 0 si lo recorta el sistema. */
const icon = (part, radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="${GRAPHITE}"/><g transform="translate(${50 - 50 * part} ${50 - 50 * part}) scale(${part})">${mark(BONE, GREEN)}</g></svg>`;
const png = (svg, size) => sharp(Buffer.from(svg), { density: 72 * (size / 100) * 2 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

await writeFile("public/icons/icon-192.png", await png(icon(0.66, 22), 192));
await writeFile("public/icons/icon-512.png", await png(icon(0.66, 22), 512));
await writeFile("public/icons/icon-maskable-512.png", await png(icon(0.52, 0), 512));
await writeFile("public/icons/apple-touch-icon.png", await png(icon(0.64, 0), 180));
await writeFile("src/app/icon.png", await png(icon(0.7, 22), 96));

// favicon.ico con un PNG de 32 px adentro
const small = await png(icon(0.78, 20), 32);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 32; head[7] = 32;
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(small.length, 14); head.writeUInt32LE(22, 18);
await writeFile("src/app/favicon.ico", Buffer.concat([head, small]));

// Correos: Tido va sobre una placa grafito para que se vea igual en claro y en oscuro.
await mkdir("public/tido", { recursive: true });
for (const mood of TIDO_MOODS) {
  const face = tidoSvg(mood, { ink: BONE, eyes: GREEN }).replace(/^<svg[^>]*>|<\/svg>$/g, "");
  await writeFile(
    `public/tido/${mood}.png`,
    await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="${GRAPHITE}"/><g transform="translate(16 16) scale(.68)">${face}</g></svg>`, 168),
  );
}
