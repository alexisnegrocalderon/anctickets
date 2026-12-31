import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

/**
 * Se indexa todo lo público. Quedan fuera el panel, el acceso del equipo, el escáner,
 * las compras y las rutas internas: no sirven en Google y algunas llevan datos personales.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/acceso-equipo", "/api/", "/dashboard", "/scan", "/vender$", "/compra", "/mis-entradas", "/boleta/", "/login", "/onboarding", "/offline"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
