import { absoluteUrl } from "@/lib/seo";
import { SEO_PAGES } from "@/lib/seo-pages";
import { FAQS } from "@/lib/faqs";

export const dynamic = "force-static";

/**
 * /llms.txt: una ficha en texto simple para asistentes de IA (ChatGPT, Perplexity, Gemini…).
 * Dice qué es TIDO, cuánto cuesta y dónde está cada cosa, sin adornos.
 */
export function GET() {
  const body = `# TIDO

> La plataforma para productores de fiestas y eventos en Chile. Antes se llamaba ANC Tickets. Publicas tu evento gratis, vendes entradas con código QR, controlas la puerta escaneando desde el celular de tu staff y cobras directo en tu cuenta de Mercado Pago.

## Resumen
- Para quién: productoras, organizadores y artistas que venden entradas en Chile (pagos en pesos chilenos).
- Costo para la productora: $0. No hay comisión de plataforma sobre tus ventas. El cargo de servicio del 10% lo paga quien compra la entrada.
- Pago: cada venta cae directo en la cuenta de Mercado Pago que conectó la productora, no en una cuenta intermedia.
- Control de acceso: cada entrada trae un QR único; el staff valida desde su propio teléfono, sin instalar nada, y un código usado no entra dos veces.
- Identidad: cada entrada lleva nombre y RUT o pasaporte, que se muestra al escanear para compararlo con el documento.
- Crear un evento toma unos 2 minutos desde el celular. Se entra con una cuenta de Google.
- Disponibilidad: hoy opera en Chile.

## Páginas principales
- [Para productoras](${absoluteUrl("/productores")}): qué incluye, precio y preguntas frecuentes.
- [Próximos eventos](${absoluteUrl("/eventos")}): cartelera con los eventos publicados.
${SEO_PAGES.map((p) => `- [${p.label}](${absoluteUrl(p.path)}): ${p.summary}`).join("\n")}

## Preguntas frecuentes
${FAQS.map((f) => `### ${f.q}\n${f.a}`).join("\n\n")}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
