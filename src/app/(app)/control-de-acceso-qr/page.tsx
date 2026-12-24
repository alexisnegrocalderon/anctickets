import type { Metadata } from "next";
import SeoPage from "@/components/seo-page";

export const metadata: Metadata = {
  title: "Control de acceso con QR gratis para eventos | TIDO Tickets",
  description:
    "Controla la entrada de tu evento escaneando códigos QR con el celular de tu staff, sin comprar equipos. Cada entrada con nombre y RUT. Gratis para productoras en Chile.",
  alternates: { canonical: "/control-de-acceso-qr" },
};

export default function Page() {
  return (
    <SeoPage
      path="/control-de-acceso-qr"
      breadcrumbName="Control de acceso QR"
      eyebrow="Control de acceso"
      h1="Control de acceso con QR para tu evento, sin pagar equipos"
      answer="Con TIDO Tickets cada entrada trae un código QR único y tu staff lo escanea desde su propio celular, sin instalar nada. Un código ya usado no vuelve a entrar y ves en vivo cuánta gente ha ingresado. Es gratis para la productora."
      mood="atento"
      sections={[
        {
          h2: "Cómo funciona en la puerta",
          steps: [
            "Compras: cada persona recibe su entrada con un QR único por correo.",
            "Agregas a tu staff: desde tu panel pones el correo de quien va a escanear.",
            "Escanean: abren el link de escaneo de tu evento, inician sesión con Google y apuntan la cámara al QR.",
            "Validan: la pantalla dice si la entrada es válida, ya fue usada o no corresponde, y muestra el nombre y el documento del titular.",
          ],
        },
        {
          h2: "Qué controlas",
          bullets: [
            "Un QR usado una vez no vuelve a entrar: se acabó pasar la misma foto de la entrada dos veces.",
            "Nombre y RUT o pasaporte por entrada, a la vista al escanear, para compararlos con el carnet.",
            "Contador de ingresos en vivo para saber cuánta gente hay adentro.",
            "El staff solo puede validar entradas: no ve tus ventas ni edita el evento.",
            "Funciona con mala señal: el escáner puede descargar la lista del evento en el teléfono y sincronizar los ingresos después.",
          ],
        },
        {
          h2: "¿Cuánto cuesta?",
          paragraphs: [
            "Para la productora, nada: no hay arriendo de equipos ni licencias por escáner. Usas los celulares que ya tiene tu equipo. El cargo de servicio del 10% lo paga quien compra la entrada.",
          ],
        },
      ]}
      faqs={[
        {
          q: "¿Necesito comprar lectores o equipos para escanear QR?",
          a: "No. Basta el celular de cada persona de tu staff. Abre el link de escaneo de tu evento, inicia sesión con Google y escanea con la cámara.",
        },
        {
          q: "¿Qué pasa si alguien intenta entrar con una entrada ya usada?",
          a: "El escáner lo marca como ya usada y muestra a qué hora ingresó. Un código no puede validarse dos veces.",
        },
        {
          q: "¿Se puede escanear sin internet?",
          a: "Sí, con la lista del evento descargada en el teléfono antes de empezar. Los ingresos se guardan y se sincronizan cuando vuelve la señal.",
        },
        {
          q: "¿Cómo verifico que la persona es la dueña de la entrada?",
          a: "Cada entrada lleva nombre y RUT o pasaporte. Al escanear aparecen en pantalla para que tu staff los compare con el documento de la persona.",
        },
      ]}
    />
  );
}
