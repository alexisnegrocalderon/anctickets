import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/color";
import { chosenAccent, dominantColor, isOwnFlyer, paletteFrom } from "@/lib/flyer-color";

const image = (...parts: [number, [number, number, number]][]) =>
  Uint8Array.from(parts.flatMap(([n, c]) => Array.from({ length: n }, () => c).flat()));

describe("color del flyer", () => {
  it("toma el color vivo y no el fondo negro", () => {
    const hex = dominantColor(image([900, [5, 5, 8]], [100, [230, 30, 120]]))!;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(g);
  });

  it("un flyer en blanco y negro no tiene color", () => {
    expect(dominantColor(image([500, [10, 10, 10]], [500, [240, 240, 240]]))).toBeNull();
    expect(dominantColor(new Uint8Array())).toBeNull();
  });

  it("los textos siempre se leen, con cualquier color", () => {
    for (let h = 0; h < 4096; h += 37) {
      const p = paletteFrom(`#${[h >> 8, (h >> 4) & 15, h & 15].map((n) => (n * 17).toString(16).padStart(2, "0")).join("")}`);
      expect(contrastRatio(p.accent, p.ink)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.onLight, "#e5e6e2")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.onDark, "#1e1f1d")).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el color elegido a mano manda; el verde de fábrica es automático", () => {
    expect(chosenAccent("custom", "#123456")).toBe("#123456");
    expect(chosenAccent("custom", "#8edb3c")).toBeNull();
    expect(chosenAccent("magenta", "#123456")).toBeNull();
    expect(chosenAccent("custom", "rojo")).toBeNull();
  });

  it("solo lee flyers de nuestro almacenamiento", () => {
    const own = "https://abc.supabase.co";
    expect(isOwnFlyer(`${own}/storage/v1/object/public/event-images/u/a.png`, own)).toBe(true);
    expect(isOwnFlyer(`${own}/storage/v1/object/public/event-images/../../../../rest/v1/x`, own)).toBe(false);
    expect(isOwnFlyer("https://otro.cl/storage/v1/object/public/event-images/a.png", own)).toBe(false);
    expect(isOwnFlyer("http://169.254.169.254/", own)).toBe(false);
    expect(isOwnFlyer("x", undefined)).toBe(false);
  });
});
