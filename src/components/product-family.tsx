/** Los cuatro productos de TIDO y en qué está cada uno. Solo dice "Disponible" lo que ya se puede usar. */
import TidoLogo from "@/components/tido-logo";

const PRODUCTS = [
  { name: "Tickets", ready: true, text: "Entradas con QR, tandas, embajadores y control en la puerta." },
  { name: "POS", ready: false, text: "La caja completa dentro de la máquina: cobra, imprime el voucher y cierra el turno." },
  { name: "Stock", ready: false, text: "El mismo stock en todas las cajas. Avisa cuando queda poco y marca lo agotado." },
  { name: "Control", ready: false, text: "Lo que vendiste en la puerta y en la barra, junto y en vivo." },
] as const;

export default function ProductFamily() {
  return (
    <section id="productos" aria-labelledby="productos-titulo" className="relative z-[1] px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 id="productos-titulo" className="reveal max-w-[20ch] text-[clamp(1.9rem,6vw,3.2rem)] leading-[1.05] text-white">
          Toda tu fiesta en una sola cuenta.
        </h2>
        <ul className="mt-7 grid list-none grid-cols-1 gap-5 p-0 min-[560px]:grid-cols-2 sm:mt-9 lg:grid-cols-4">
          {PRODUCTS.map((p) => (
            <li key={p.name} className="lg reveal flex flex-col rounded-[26px] p-6">
              <h3 className="text-white">
                <TidoLogo size={50} product={p.name} />
                <span className="sr-only">TIDO {p.name}</span>
              </h3>
              <p className="mt-4 text-[0.95rem] leading-6 text-[var(--anc-muted-text)]">{p.text}</p>
              <p className={`mt-auto pt-5 text-sm font-bold ${p.ready ? "text-[var(--anc-at)]" : "text-[var(--anc-text-2)]"}`}>
                {p.ready ? "Disponible hoy" : "Muy pronto"}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
