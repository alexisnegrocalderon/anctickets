/** Geometría del reloj de ventas: 24 horas alrededor, medianoche arriba, en un lienzo de 400 × 400. */
export const HOURS = Array.from({ length: 24 }, (_, h) => h);
export const two = (n: number) => String(n).padStart(2, "0");

/** Dónde queda la hora [hour] a [r] del centro. */
export const at = (hour: number, r: number): [number, number] => {
  const a = (hour / 24) * 2 * Math.PI;
  return [200 + r * Math.sin(a), 200 - r * Math.cos(a)];
};

/** La zona que se toca para elegir una hora. */
export const wedge = (h: number) => `M${at(h - 0.5, 104)}L${at(h - 0.5, 200)}A200 200 0 0 1 ${at(h + 0.5, 200)}L${at(h + 0.5, 104)}A104 104 0 0 0 ${at(h - 0.5, 104)}Z`;
