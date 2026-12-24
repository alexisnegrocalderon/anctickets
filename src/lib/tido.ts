/**
 * Tido: el logo de TIDO y, a la vez, su acompañante. Las dos barras del isotipo son
 * sus ojos, así que cada expresión cambia solo las barras. Todo es un trazo en un
 * lienzo de 100 x 100: sirve igual en la web, en los correos (PNG) y al compartir.
 */
export const TIDO_PAPER = "M75.52 13L32.52 13Q21.52 13 19.58 24L8.48 87Q16.96 81 23.03 81C31.13 81 28.73 87 35.48 87C42.23 87 41.93 81 50.03 81Q56.11 81 62.48 87L75.52 13M75.52 13L81.52 13Q92.52 13 90.58 24L88.82 34L71.82 34";
/** Contorno cerrado de la hoja, para rellenarla cuando va sobre una foto. */
export const TIDO_SHEET = "M75.52 13L32.52 13Q21.52 13 19.58 24L8.48 87Q16.96 81 23.03 81C31.13 81 28.73 87 35.48 87C42.23 87 41.93 81 50.03 81Q56.11 81 62.48 87L75.52 13z";
export const TIDO_BARS = "M37.96 35H44.96L31.1 59H24.1zM53.96 35H60.96L47.1 59H40.1z";

/** Para menos de 40 px: el trazo engorda y las barras se separan. */
export const TIDO_PAPER_SMALL = "M75.52 13L31.52 13Q20.52 13 18.58 24L7.65 86Q16.1 81 22.28 81C30.53 81 28.28 86 35.15 86C42.03 86 41.53 81 49.78 81Q55.97 81 62.65 86L75.52 13M75.52 13L82.52 13Q93.52 13 91.58 24L89.64 35L71.64 35";
export const TIDO_BARS_SMALL = "M35.67 35.5H43.67L30.39 58.5H22.39zM53.67 35.5H61.67L48.39 58.5H40.39z";

/** Las letras TIDO, ya convertidas a trazos (Montserrat ExtraBold Italic, licencia OFL). */
export const TIDO_LETTERS = "M164 0 273 -543H58L90 -700H717L685 -543H471L362 0ZM639 0 779 -700H977L837 0ZM966 0 1106 -700H1410Q1520 -700 1598.5 -664Q1677 -628 1719 -562.5Q1761 -497 1761 -406Q1761 -313 1729 -238.5Q1697 -164 1639 -110.5Q1581 -57 1501 -28.5Q1421 0 1324 0ZM1196 -158H1330Q1405 -158 1456 -189Q1507 -220 1534 -273.5Q1561 -327 1561 -394Q1561 -441 1541.5 -474Q1522 -507 1483.5 -524.5Q1445 -542 1388 -542H1272ZM2158 14Q2050 14 1972 -25.5Q1894 -65 1852 -134Q1810 -203 1810 -294Q1810 -386 1842 -462.5Q1874 -539 1932 -595.5Q1990 -652 2070.5 -683Q2151 -714 2247 -714Q2355 -714 2433 -674.5Q2511 -635 2553 -566Q2595 -497 2595 -406Q2595 -314 2563 -237.5Q2531 -161 2473 -104.5Q2415 -48 2334.5 -17Q2254 14 2158 14ZM2175 -150Q2227 -150 2267.5 -169Q2308 -188 2336.5 -222.5Q2365 -257 2380 -301Q2395 -345 2395 -394Q2395 -441 2375.5 -476Q2356 -511 2319.5 -530.5Q2283 -550 2230 -550Q2179 -550 2138 -531Q2097 -512 2068.5 -477.5Q2040 -443 2025 -399Q2010 -355 2010 -306Q2010 -260 2029.5 -224.5Q2049 -189 2085.5 -169.5Q2122 -150 2175 -150Z";
export const TIDO_LETTERS_WIDTH = 2598;
export const TIDO_LETTERS_CAP = 700;

/** Ojos de cada expresión: trazos de punta redonda. */
export const TIDO_EYES = {
  /** Mira de frente: te escucha. */
  atento: ["M34 38V56", "M53 38V56"],
  /** Sonríe con los ojos: compra lista, evento publicado. */
  feliz: ["M27.5 51.5Q33 38 38.5 51.5", "M49 51.5Q54.5 38 60 51.5"],
  /** Guiña: saluda. */
  guino: ["M34 38V56", "M48.5 51.5Q54 38 59.5 51.5"],
  /** Mira hacia arriba: busca o carga. */
  piensa: ["M36 42V48", "M54 38V44"],
  /** Ojos bien abiertos: algo necesita atención. */
  avisa: ["M35 36V58", "M54 36V58"],
  /** Duerme: sin internet o sin eventos. */
  duerme: ["M28.5 51H36.5", "M50 51H58"],
} as const;

export type TidoMood = keyof typeof TIDO_EYES;
export const TIDO_MOODS = Object.keys(TIDO_EYES) as TidoMood[];

export interface TidoColors {
  ink: string;
  eyes: string;
  /** Relleno de la hoja; sin él queda transparente. */
  sheet?: string;
}

/** SVG suelto de Tido o del isotipo ("logo"), para imágenes al compartir, correos e íconos. */
export function tidoSvg(mood: TidoMood | "logo", { ink, eyes, sheet }: TidoColors): string {
  const face =
    mood === "logo"
      ? `<path d="${TIDO_BARS}" fill="${eyes}" stroke="${eyes}" stroke-width="3" stroke-linejoin="round"/>`
      : `<path d="${TIDO_EYES[mood].join("")}" fill="none" stroke="${eyes}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${sheet ? `<path d="${TIDO_SHEET}" fill="${sheet}"/>` : ""}<path d="${TIDO_PAPER}" fill="none" stroke="${ink}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>${face}</svg>`;
}

/** El logo completo (isotipo + letras) como SVG suelto. Mide 100 de alto. */
export function tidoLogoSvg({ ink, eyes }: TidoColors): { svg: string; ratio: number } {
  const scale = 50 / TIDO_LETTERS_CAP;
  const width = 104 + TIDO_LETTERS_WIDTH * scale;
  const inner = tidoSvg("logo", { ink, eyes }).replace(/^<svg[^>]*>|<\/svg>$/g, "");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width.toFixed(1)} 100">${inner}<path transform="translate(104 75) scale(${scale.toFixed(5)})" d="${TIDO_LETTERS}" fill="${ink}"/></svg>`,
    ratio: width / 100,
  };
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
