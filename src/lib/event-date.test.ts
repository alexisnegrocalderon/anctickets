import { describe, expect, it } from "vitest";
import { eventInstant, wallNowIso } from "@/lib/event-date";
import { eventJsonLd } from "@/lib/seo";
import { formatChileDate } from "@/lib/tiers";

/** La productora escribió "sábado 19 de diciembre, 22:00": la base guarda 22:00Z. */
const STORED = "2026-12-19T22:00:00+00:00";

describe("hora del evento", () => {
  it("la hora que escribió la productora es la que se muestra", () => {
    expect(formatChileDate(eventInstant(STORED))).toBe("sáb 19 dic, 22:00");
  });
  it("en invierno también (Chile a UTC-4)", () => {
    expect(formatChileDate(eventInstant("2026-07-10T23:30:00+00:00"))).toBe("vie 10 jul, 23:30");
  });
  it("un evento de las 22:00 sigue en cartelera a las 21:59 de Chile y sale a las 22:01", () => {
    const at = (chile: string) => Date.parse(`2026-12-19T${chile}:00-03:00`);
    expect(Date.parse(STORED) >= Date.parse(wallNowIso(at("21:59")))).toBe(true);
    expect(Date.parse(STORED) >= Date.parse(wallNowIso(at("22:01")))).toBe(false);
  });
  it("Google recibe el instante real", () => {
    const event = { title: "Noche Neón", slug: "noche-neon", description: null, venue: "Galpón Norte", event_date: STORED, image_url: null };
    expect(eventJsonLd(event, [], null)?.startDate).toBe("2026-12-20T01:00:00.000Z");
  });
  it("una fecha ilegible no rompe", () => {
    expect(eventInstant("no-es-fecha")).toBe("no-es-fecha");
  });
});
