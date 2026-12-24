/**
 * Manifest propio del admin: al "Agregar a pantalla de inicio" desde /admin, la app
 * abre /ingreso (el ingreso de administración) y no el panel de la productora (el manifest
 * general apunta a /dashboard/events). Es público a propósito: el navegador lo pide
 * sin sesión, y solo contiene nombre, íconos y la dirección de inicio.
 */
export const dynamic = "force-static";

export function GET() {
  const manifest = {
    name: "TIDO Admin",
    short_name: "TIDO Admin",
    description: "Administración de TIDO Tickets.",
    lang: "es-CL",
    id: "/admin",
    start_url: "/ingreso",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}
