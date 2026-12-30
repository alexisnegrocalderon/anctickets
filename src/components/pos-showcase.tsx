/**
 * TIDO POS en la portada: el recorrido de un pedido en la máquina, con la app real y
 * el voucher que imprime. El pedido es el mismo de la máquina de arriba.
 * Queda oscuro en los dos modos, como la pantalla de la máquina de noche.
 */
import TidoLogo from "@/components/tido-logo";

const STEPS = [
  { src: "/producto/caja.webp", alt: "Pantalla de la caja con dos mojitos y un gin tonic en el pedido", caption: "Arma el pedido" },
  { src: "/producto/cobro.webp", alt: "Pantalla de cobro con la propina y el total del pedido", caption: "Cobra con tarjeta" },
] as const;

export default function PosShowcase() {
  return (
    <section id="pos" aria-labelledby="pos-titulo" className="relative z-[1] px-3 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="pos-show anc-on-dark reveal">
        <div className="pos-copy">
          <TidoLogo size={54} product="POS" className="text-white" />
          <h2 id="pos-titulo">La caja de tu barra, dentro de la máquina.</h2>
          <p>
            Quien atiende arma el pedido, cobra con tarjeta y entrega un voucher para retirar en la barra. Todo en el
            mismo equipo.
          </p>
          <ul>
            <li>Carta, propina y happy hour automático.</li>
            <li>El mismo stock en todas tus cajas.</li>
            <li>Un PIN por persona y cierre de turno.</li>
          </ul>
          <p className="pos-soon">Muy pronto</p>
        </div>

        <ol className="pos-steps">
          {STEPS.map((s) => (
            <li key={s.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt={s.alt} width={720} height={1280} loading="lazy" decoding="async" className="pos-screen" />
              <span>{s.caption}</span>
            </li>
          ))}
          <li className="pos-print">
            <div className="pos-paper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/producto/voucher.webp"
                alt="Voucher impreso: pedido 142, dos mojitos y un gin tonic, con un código QR y el texto Retira en la barra"
                width={1160}
                height={1933}
                loading="lazy"
                decoding="async"
              />
            </div>
            <span>Entrega el voucher</span>
          </li>
        </ol>
      </div>
    </section>
  );
}
