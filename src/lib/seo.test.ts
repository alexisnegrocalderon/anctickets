import { describe, expect, it, vi } from "vitest";
import { breadcrumbJsonLd, eventJsonLd, faqJsonLd, softwareJsonLd } from "./seo";

vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tickets.test/");

const event = {
  title: "ACRUX 23",
  slug: "acrux23",
  description: "Fiesta",
  venue: "Club Central, Santiago",
  event_date: "2026-12-20T23:00:00Z",
  image_url: "https://img.test/a.jpg",
};
const tier = { base_price: 3000, quantity: 10, sold_count: 0, reserved_count: 0, paused: false };

describe("seo", () => {
  it("declara el software gratis para la productora", () => {
    const ld = softwareJsonLd() as { offers: { price: string; priceCurrency: string } };
    expect(ld.offers.price).toBe("0");
    expect(ld.offers.priceCurrency).toBe("CLP");
  });

  it("arma el FAQPage con todas las preguntas", () => {
    const ld = faqJsonLd([{ q: "a?", a: "b" }, { q: "c?", a: "d" }]) as { mainEntity: unknown[] };
    expect(ld.mainEntity).toHaveLength(2);
  });

  it("las rutas del breadcrumb salen absolutas y sin doble barra", () => {
    const ld = breadcrumbJsonLd([{ name: "Inicio", path: "/" }, { name: "X", path: "/x" }]) as {
      itemListElement: { item: string; position: number }[];
    };
    expect(ld.itemListElement.map((i) => i.item)).toEqual(["https://tickets.test/", "https://tickets.test/x"]);
    expect(ld.itemListElement[1].position).toBe(2);
  });

  it("evento con cupo: InStock, precio en CLP y URL absoluta", () => {
    const ld = eventJsonLd(event, [tier], "Productora X") as { offers: { availability: string; price: string; url: string }[] };
    expect(ld.offers[0]).toMatchObject({ availability: "https://schema.org/InStock", price: "3000", url: "https://tickets.test/acrux23" });
  });

  it("tanda agotada, pausada o productora suspendida: SoldOut", () => {
    const sold = { ...tier, sold_count: 10 };
    const paused = { ...tier, paused: true };
    const get = (t: typeof tier, susp = false) =>
      (eventJsonLd(event, [t], null, susp) as { offers: { availability: string }[] }).offers[0].availability;
    expect(get(sold)).toBe("https://schema.org/SoldOut");
    expect(get(paused)).toBe("https://schema.org/SoldOut");
    expect(get(tier, true)).toBe("https://schema.org/SoldOut");
  });

  it("sin lugar o con fecha inválida no se declara evento", () => {
    expect(eventJsonLd({ ...event, venue: null }, [tier], null)).toBeNull();
    expect(eventJsonLd({ ...event, event_date: "no-es-fecha" }, [tier], null)).toBeNull();
  });
});
