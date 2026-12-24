import { describe, expect, it } from "vitest";
import { cleanLogo } from "@/lib/logo-clean";

const SIZE = 20;
function logo(bg: number[], ink: number[], at = (x: number, y: number) => x > 6 && x < 13 && y > 6 && y < 13) {
  const px = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) px.set(at(x, y) ? ink : bg, (y * SIZE + x) * 4);
  return px;
}
const pixel = (px: Uint8Array, x: number, y: number) => [...px.slice((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];

describe("logo sin fondo", () => {
  it("quita el fondo negro o blanco y deja la marca intacta", () => {
    for (const bg of [[0, 0, 0, 255], [255, 255, 255, 255], [250, 248, 252, 255]]) {
      const px = logo(bg, [230, 30, 120, 255]);
      expect(cleanLogo(px, SIZE, SIZE)).toBe("cleaned");
      expect(pixel(px, 0, 0)[3]).toBe(0);
      expect(pixel(px, 10, 10)).toEqual([230, 30, 120, 255]);
    }
  });

  it("limpia también el hueco dentro de un anillo", () => {
    const px = logo([0, 0, 0, 255], [230, 30, 120, 255], (x, y) => {
      const d = Math.hypot(x - 10, y - 10);
      return d > 3 && d < 7;
    });
    cleanLogo(px, SIZE, SIZE);
    expect(pixel(px, 10, 10)[3]).toBe(0);
  });

  it("no toca un logo que ya viene sin fondo", () => {
    const px = logo([0, 0, 0, 0], [230, 30, 120, 255]);
    const before = px.slice();
    expect(cleanLogo(px, SIZE, SIZE)).toBe("transparent");
    expect(px).toEqual(before);
  });

  it("no toca una foto ni un cuadro sin marca", () => {
    const photo = logo([0, 0, 0, 255], [0, 0, 0, 255]);
    for (let i = 0; i < photo.length; i += 4) photo[i] = (i * 7) % 256;
    const before = photo.slice();
    expect(cleanLogo(photo, SIZE, SIZE)).toBe("untouched");
    expect(photo).toEqual(before);
    expect(cleanLogo(logo([9, 9, 9, 255], [9, 9, 9, 255]), SIZE, SIZE)).toBe("untouched");
  });

  it("un logo negro pasa a blanco para que se vea sobre la portada", () => {
    const px = logo([255, 255, 255, 255], [10, 10, 10, 255]);
    cleanLogo(px, SIZE, SIZE);
    expect(pixel(px, 10, 10)).toEqual([255, 255, 255, 255]);
    expect(pixel(px, 0, 0)[3]).toBe(0);
  });
});
