/**
 * Quita el fondo liso de un logo (negro, blanco o de un color) para que en la página se vea solo la marca.
 * Trabaja sobre píxeles RGBA seguidos. Si el fondo no es liso (una foto, un degradé), no toca nada.
 */

/** Hasta aquí es fondo; desde SOLID es logo; entre medio, borde suave. */
const CLEAR = 26;
const SOLID = 92;

function median(values: number[]): number {
  const sorted = values.sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

export type LogoResult = "transparent" | "cleaned" | "untouched";

export function cleanLogo(px: Uint8Array, width: number, height: number): LogoResult {
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);

  // Ya venía sin fondo.
  const clear = border.filter((i) => px[i * 4 + 3] < 40).length;
  let result: LogoResult = "transparent";

  if (clear < border.length * 0.5) {
    const bg = [0, 1, 2].map((c) => median(border.map((i) => px[i * 4 + c])));
    const distance = (i: number) => Math.max(...bg.map((v, c) => Math.abs(px[i * 4 + c] - v)));
    if (border.filter((i) => distance(i) <= CLEAR).length < border.length * 0.85) return "untouched";

    let kept = 0;
    const alpha = new Float32Array(width * height);
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = Math.min(1, Math.max(0, (distance(i) - CLEAR) / (SOLID - CLEAR)));
      if (alpha[i] > 0.5) kept++;
    }
    // Quedaría vacío: el logo es casi del mismo color que su fondo.
    if (kept < alpha.length * 0.004) return "untouched";

    for (let i = 0; i < alpha.length; i++) {
      const a = alpha[i];
      // Se le saca el color del fondo al borde suave, para que no quede un halo.
      if (a > 0 && a < 1) {
        for (let c = 0; c < 3; c++) {
          px[i * 4 + c] = Math.min(255, Math.max(0, Math.round((px[i * 4 + c] - (1 - a) * bg[c]) / a)));
        }
      }
      px[i * 4 + 3] = Math.round(px[i * 4 + 3] * a);
    }
    result = "cleaned";
  }

  // Un logo negro o gris oscuro desaparecería sobre la portada: pasa a blanco. Los de color no se tocan.
  let ink = 0;
  let dark = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    ink++;
    const max = Math.max(px[i], px[i + 1], px[i + 2]);
    if (max < 90 && max - Math.min(px[i], px[i + 1], px[i + 2]) < 28) dark++;
  }
  if (ink > 0 && dark > ink * 0.92) {
    for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255;
  }
  return result;
}

/** Dirección del logo ya limpio. */
export function cleanLogoUrl(url: string): string {
  return `/api/logo?v=1&u=${encodeURIComponent(url)}`;
}
