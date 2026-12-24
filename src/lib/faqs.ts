/**
 * Preguntas frecuentes de TIDO Tickets. Una sola fuente: se muestran en /productores
 * (acordeón) y se declaran como datos estructurados (FAQPage) para Google y las IA.
 * Cada respuesta debe poder leerse sola, sin contexto.
 */
export type Faq = { q: string; a: string };

export const FAQS: Faq[] = [
  {
    q: "¿Cuánto cuesta publicar un evento?",
    a: "Nada. Crear tu evento y publicarlo en TIDO es gratis. No cobramos comisión de plataforma sobre tus ventas: el cargo de servicio del 10% lo paga quien compra la entrada.",
  },
  {
    q: "¿Cuándo recibo la plata de mis ventas?",
    a: "Apenas se confirma el pago. Cada venta llega directo a la cuenta de Mercado Pago de tu organización, la misma que tú conectaste — no pasa por una cuenta intermedia de TIDO ni espera una liquidación nuestra.",
  },
  {
    q: "¿Necesito una cuenta de empresa para vender?",
    a: "No. Puedes conectar cualquier cuenta de Mercado Pago, personal o de organización, siempre que puedas operarla como vendedor.",
  },
  {
    q: "¿Cómo controlo el acceso el día del evento?",
    a: "Cada entrada tiene un código QR único. Desde tu panel agregas el correo de tu staff de puerta: ellos inician sesión con Google, abren el link de escaneo de tu evento y validan desde su propio teléfono, sin instalar nada. Un código ya usado no vuelve a entrar y el contador te muestra cuántos han ingresado. El staff solo puede validar entradas: no ve tus ventas ni edita el evento.",
  },
  {
    q: "¿Qué pasa si necesito hacer un reembolso?",
    a: "TIDO no reembolsa automáticamente: lo coordinas con tu comprador y lo procesas tú desde tu cuenta de Mercado Pago, que es donde cayó el pago. Cuando Mercado Pago nos avisa del reembolso, la entrada se anula sola y el cupo vuelve a quedar disponible.",
  },
];
