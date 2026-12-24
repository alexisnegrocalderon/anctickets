import type { Metadata } from "next";
import Link from "next/link";
import Tido from "@/components/tido";
import { calculateFees } from "@/lib/fees";
import { EXTRA_DEVICE_PRICE, FREE_FEATURES, PAID_PLANS } from "@/lib/plans";
import "./planes.css";

export const metadata: Metadata = {
  title: "Planes: entradas gratis, y caja para tu barra | TIDO",
  description: "Vende y escanea entradas gratis, sin límites. Muy pronto: caja para la barra, guardarropía, cocina y TIDO dentro de tus máquinas de pago.",
  alternates: { canonical: "/planes" },
};

const clp = (n: number) => `$${n.toLocaleString("es-CL")}`;

function List({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((t) => (
        <li key={t}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.8" /></svg>
          {t}
        </li>
      ))}
    </ul>
  );
}

export default function PlanesPage() {
  const fees = calculateFees(10_000);
  return (
    <main className="planes">
      <header>
        <h1>Las entradas, gratis. La barra, cuando la necesites.</h1>
        <p>Cada plan incluye todo lo del anterior. Elige por evento o por mes.</p>
      </header>

      <section className="plan plan--free" aria-labelledby="plan-gratis">
        <div>
          <h2 id="plan-gratis">Gratis</h2>
          <p className="plan-for">Todo para vender entradas y controlar la puerta.</p>
          <p className="plan-price">$0</p>
          <Link href="/login?next=/dashboard/events" className="plan-btn">Crear mi evento gratis</Link>
        </div>
        <List items={FREE_FEATURES} />
      </section>

      <div className="planes-paid">
        {PAID_PLANS.map((p) => (
          <section key={p.id} className={`plan plan--${p.id}`} aria-labelledby={`plan-${p.id}`}>
            <div className="plan-top">
              <h2 id={`plan-${p.id}`}>{p.name}</h2>
              <span>Muy pronto</span>
            </div>
            <p className="plan-for">{p.blurb}</p>
            <p className="plan-price">{clp(p.eventPrice)} <small>por evento</small></p>
            <p className="plan-alt">o <strong>{clp(p.monthPrice)} al mes</strong>, con todos tus eventos</p>
            <p className="plan-devices">Para {p.devices} {p.deviceLabel}</p>
            <div className="plan-tear" />
            <p className="plan-plus">{p.plus}</p>
            <List items={p.features} />
          </section>
        ))}
      </div>
      <p className="planes-note">
        Precios con IVA incluido. La mensualidad conviene desde dos eventos al mes. Cada equipo extra suma {clp(EXTRA_DEVICE_PRICE)} por evento o por mes. Los celulares, tablets y máquinas de pago los pones tú.
      </p>

      <section className="planes-fee" aria-labelledby="cargo">
        <Tido mood="guino" width={84} />
        <div>
          <h2 id="cargo">El cargo de las entradas es igual en todos los planes</h2>
          <p>
            Lo paga quien compra: es el 10% del total. En una entrada de {clp(fees.basePrice)}, el comprador paga {clp(fees.totalAmount)} y tú recibes {clp(fees.basePrice)}, directo en tu Mercado Pago.
          </p>
        </div>
      </section>
    </main>
  );
}
