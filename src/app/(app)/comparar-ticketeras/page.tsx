import type { Metadata } from "next";
import SeoPage from "@/components/seo-page";

export const metadata: Metadata = {
  title: "Cómo elegir una ticketera en Chile: comisiones, pagos y control | TIDO Tickets",
  description:
    "Qué mirar al comparar ticketeras: comisión para la productora, cuándo llega el dinero, control de acceso y datos de los asistentes. Guía para productoras en Chile.",
  alternates: { canonical: "/comparar-ticketeras" },
};

export default function Page() {
  return (
    <SeoPage
      path="/comparar-ticketeras"
      breadcrumbName="Comparar ticketeras"
      eyebrow="Guía"
      h1="Cómo comparar ticketeras antes de vender tu evento"
      answer="Al elegir una ticketera conviene mirar cuatro cosas: quién paga la comisión, cuándo llega la plata, cómo se controla la puerta y qué datos quedan de cada asistente. TIDO Tickets es gratis para la productora, paga directo a tu Mercado Pago y escanea con el celular de tu staff."
      mood="piensa"
      sections={[
        {
          h2: "Las cuatro preguntas que importan",
          bullets: [
            "¿Quién paga la comisión? Revisa si se descuenta de lo que tú recibes o si se suma al precio que paga el comprador.",
            "¿Cuándo llega el dinero? Pregunta si cae apenas se confirma el pago o si hay que esperar una liquidación, incluso hasta después del evento.",
            "¿Cómo se controla la puerta? Averigua si necesitas arrendar equipos o si basta el celular de tu staff.",
            "¿Qué datos quedan de cada asistente? Si tienes que verificar identidad en la puerta, necesitas nombre y documento por entrada.",
          ],
        },
        {
          h2: "Cómo responde TIDO Tickets",
          bullets: [
            "Comisión: $0 para la productora. El cargo de servicio del 10% lo paga quien compra.",
            "Pago: directo a tu cuenta de Mercado Pago, apenas se confirma, sin cuenta intermedia.",
            "Puerta: escaneo desde el celular de tu staff, sin instalar nada y sin equipos.",
            "Datos: nombre y RUT o pasaporte por entrada, visibles al escanear.",
          ],
        },
        {
          h2: "Cómo comparar con datos y no con promesas",
          paragraphs: [
            "Pide a cada ticketera las condiciones por escrito y haz la cuenta con un caso real: tu precio de entrada, tu cupo y la fecha en que necesitas el dinero. Compara cuánto recibirías tú por entrada, no solo el porcentaje.",
          ],
        },
      ]}
      faqs={[
        {
          q: "¿Cuál es la mejor ticketera para una productora chica?",
          a: "La que no te cobre por empezar y te pague rápido. TIDO Tickets no cobra por publicar ni comisión de plataforma, y el dinero llega directo a tu Mercado Pago.",
        },
        {
          q: "¿Qué significa que el cargo de servicio lo pague el comprador?",
          a: "Que el 10% se suma al precio de la entrada al momento de pagar. Tú recibes el valor base que definiste, completo.",
        },
        {
          q: "¿Puedo probar sin compromiso?",
          a: "Sí. Crear una cuenta y publicar un evento es gratis, sin contrato ni tarjeta de crédito.",
        },
      ]}
    />
  );
}
