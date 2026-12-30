import type { NextConfig } from "next";

/** La dirección de antes. Cuando el sitio pasa a otra, los enlaces ya compartidos llevan a la nueva. */
const OLD_HOST = "tickets.ancdigital.cl";
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
const moved = site.startsWith("https://") && new URL(site).host !== OLD_HOST;

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // El service worker nunca debe quedar en caché HTTP para que las versiones nuevas lleguen.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  async redirects() {
    // Se hacen aquí (y no en la página) porque el layout de /dashboard exige
    // que el usuario sea productor y mandaría a /onboarding antes de redirigir.
    return [
      { source: "/dashboard/tickets", destination: "/mis-entradas", permanent: false },
      { source: "/dashboard/events/:id/scan", destination: "/scan/:id", permanent: false },
      // La portada de productoras ahora es la raíz.
      { source: "/productores", destination: "/", permanent: false },
      // /api y /auth se quedan: Mercado Pago avisa los pagos a la dirección con que nació cada compra.
      // Temporal a propósito: si la dirección nueva falla se puede volver atrás sin que el navegador la recuerde.
      ...(moved
        ? [
            {
              source: "/:path((?!api/|auth/).*)",
              has: [{ type: "host" as const, value: OLD_HOST }],
              destination: `${site}/:path`,
              permanent: false,
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
