import type { Metadata } from "next";
import SeoPage from "@/components/seo-page";

export const metadata: Metadata = {
  title: "Vender entradas online sin costo para la productora | TIDO Tickets",
  description:
    "Publica tu evento y vende entradas con QR sin pagar comisión de plataforma. El pago llega directo a tu cuenta de Mercado Pago. Ticketera gratis para productoras en Chile.",
  alternates: { canonical: "/vender-entradas-gratis" },
};

export default function Page() {
  return (
    <SeoPage
      path="/vender-entradas-gratis"
      breadcrumbName="Vender entradas gratis"
      eyebrow="Vende sin costo"
      h1="Vende entradas online sin costo para tu productora"
      answer="En TIDO Tickets publicar tu evento es gratis y no cobramos comisión de plataforma sobre tus ventas: el cargo de servicio del 10% lo paga quien compra la entrada. Cada venta cae directo en tu cuenta de Mercado Pago."
      mood="feliz"
      sections={[
        {
          h2: "Qué pagas y qué no pagas",
          bullets: [
            "Publicar el evento: $0.",
            "Comisión de plataforma sobre tus ventas: $0.",
            "Escanear entradas en la puerta: $0, con los celulares de tu staff.",
            "Cargo de servicio: 10% sobre el total, y lo paga quien compra. Tú recibes el valor base completo de cada entrada.",
          ],
        },
        {
          h2: "Cómo llega la plata",
          paragraphs: [
            "Conectas tu cuenta de Mercado Pago y cada pago se acredita directamente ahí, apenas se confirma. No pasa por una cuenta intermedia de TIDO ni esperas una liquidación nuestra. La cuenta puede ser personal o de organización.",
          ],
        },
        {
          h2: "Qué incluye",
          bullets: [
            "Página de venta propia para tu evento, lista para compartir en Instagram y WhatsApp.",
            "Varias tandas de entradas, con precio y cupo por tanda, y códigos de descuento.",
            "Entradas con QR único, nombre y RUT o pasaporte por entrada.",
            "Ventas en vivo en tu panel.",
          ],
        },
      ]}
      faqs={[
        {
          q: "¿De verdad es gratis para la productora?",
          a: "Sí. No pagas por publicar ni comisión de plataforma sobre tus ventas. El único cargo es el de servicio del 10%, que se suma al precio y lo paga quien compra.",
        },
        {
          q: "¿Cuánto recibo por cada entrada?",
          a: "El valor base que tú definiste, completo. Si publicas una entrada a $10.000, recibes $10.000; quien compra paga ese valor más el cargo de servicio.",
        },
        {
          q: "¿Necesito empresa para vender?",
          a: "No. Puedes conectar una cuenta de Mercado Pago personal o de organización, siempre que puedas operarla como vendedor.",
        },
        {
          q: "¿Y si hay un reembolso?",
          a: "Lo coordinas con tu comprador y lo procesas desde tu cuenta de Mercado Pago. Cuando Mercado Pago avisa del reembolso, la entrada se anula sola y el cupo vuelve a quedar disponible.",
        },
      ]}
    />
  );
}
