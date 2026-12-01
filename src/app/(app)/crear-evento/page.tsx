import type { Metadata } from "next";
import SeoPage from "@/components/seo-page";

export const metadata: Metadata = {
  title: "Cómo crear un evento con entradas QR en 2 minutos | ANC Tickets",
  description:
    "Paso a paso para crear tu evento y vender entradas con QR desde el celular, en unos 2 minutos. Gratis para productoras en Chile.",
  alternates: { canonical: "/crear-evento" },
};

export default function Page() {
  return (
    <SeoPage
      path="/crear-evento"
      breadcrumbName="Crear evento"
      eyebrow="Paso a paso"
      h1="Crea tu evento con entradas QR en 2 minutos"
      answer="Entras con tu cuenta de Google, completas el título, la fecha y el lugar, subes la imagen, defines tus entradas y publicas. Todo se hace desde el celular y toma unos 2 minutos. Es gratis."
      pose="celebra"
      sections={[
        {
          h2: "Los pasos",
          steps: [
            "Entra con Google: sin formularios largos ni tarjeta de crédito.",
            "Marca: pon el nombre de tu productora o colectivo.",
            "Título, fecha y lugar de tu evento.",
            "Descripción: cuéntales a tus asistentes de qué se trata.",
            "Imagen: sube el afiche o la foto del evento.",
            "Entradas: crea una o varias tandas con su precio y cupo.",
            "Revisión y publicar: ves cómo queda y compartes tu link.",
          ],
        },
        {
          h2: "Antes de vender, conecta tu Mercado Pago",
          paragraphs: [
            "Para cobrar conectas tu cuenta de Mercado Pago una sola vez. Desde ahí, cada venta llega directo a tu cuenta.",
          ],
        },
        {
          h2: "El día del evento",
          paragraphs: [
            "Agrega el correo de tu staff de puerta y listo: escanean los QR desde su celular, sin instalar nada.",
          ],
        },
      ]}
      faqs={[
        {
          q: "¿Cuánto demora crear un evento?",
          a: "Unos 2 minutos si ya tienes el afiche y los precios a mano. Puedes dejarlo en borrador y terminarlo después.",
        },
        {
          q: "¿Puedo hacerlo todo desde el celular?",
          a: "Sí. ANC Tickets está pensado para usarse desde el teléfono, y se puede instalar como app.",
        },
        {
          q: "¿Tengo que pagar para publicar?",
          a: "No. Publicar es gratis y no hay comisión de plataforma sobre tus ventas.",
        },
        {
          q: "¿Qué datos pido a quien compra?",
          a: "Nombre, apellido y RUT o pasaporte por cada entrada, y el correo de quien compra; el WhatsApp es opcional. El documento se muestra al escanear la entrada en la puerta.",
        },
      ]}
    />
  );
}
