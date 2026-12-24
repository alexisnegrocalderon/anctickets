import type { Metadata } from "next";
import Link from "next/link";
import Tido from "@/components/tido";
import { calculateFees } from "@/lib/fees";
import { EVENTS_FOR_MONTHLY, FREE_LIMITS, PLAN_ROWS, PRO_EVENT_PRICE, PRO_MONTH_PRICE, ticketsToPayPro } from "@/lib/plans";
import "./planes.css";

export const metadata: Metadata = {
  title: "Planes: gratis para vender, Pro para vender más | TIDO Tickets",
  description: "Vende y escanea entradas gratis. Con Pro sumas embajadores, descuentos y cortesías sin límite, y tu propia marca.",
  alternates: { canonical: "/planes" },
};

const clp = (n: number) => `$${n.toLocaleString("es-CL")}`;
const SAMPLE = 10_000;

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.8" /></svg>
  );
}

function List({ items }: { items: string[] }) {
  return <ul>{items.map((t) => <li key={t}><Check />{t}</li>)}</ul>;
}

const cell = (v: string | boolean) => (v === true ? <><Check /><span className="sr-only">Incluido</span></> : v === false ? <><span aria-hidden="true">–</span><span className="sr-only">No incluido</span></> : v);

export default function PlanesPage() {
  const fees = calculateFees(SAMPLE);
  return (
    <main className="planes">
      <header>
        <h1>Parte gratis. Pasa a Pro cuando quieras vender más.</h1>
        <p>En los dos planes recibes el 100% del precio de tu entrada, directo en tu Mercado Pago.</p>
      </header>

      <div className="planes-pair">
        <section className="plan" aria-labelledby="plan-gratis">
          <h2 id="plan-gratis">Gratis</h2>
          <p className="plan-for">Para vender y controlar la puerta.</p>
          <p className="plan-price">$0</p>
          <p className="plan-alt">Siempre, sin tarjeta de crédito</p>
          <Link href="/login?next=/dashboard/events" className="plan-btn">Crear mi evento gratis</Link>
          <div className="plan-tear" />
          <List
            items={[
              "Eventos y entradas sin límite",
              "Página con los colores de tu flyer",
              "Escáner QR con tu equipo de puerta",
              "Panel con vendidas, recaudado e ingresados",
              "Lista de asistentes para descargar",
              `Para probar: ${FREE_LIMITS.ambassadors} embajador, ${FREE_LIMITS.discountCodes} código y ${FREE_LIMITS.courtesies} cortesías por evento`,
            ]}
          />
        </section>

        <section className="plan plan--pro" aria-labelledby="plan-pro">
          <div className="plan-top">
            <h2 id="plan-pro">Pro</h2>
            <span>Muy pronto</span>
          </div>
          <p className="plan-for">Para llenar el evento con tu propia marca.</p>
          <p className="plan-price">{clp(PRO_EVENT_PRICE)} <small>por evento</small></p>
          <p className="plan-alt">
            o {clp(PRO_MONTH_PRICE)} al mes con todos tus eventos. Conviene desde {EVENTS_FOR_MONTHLY} al mes. IVA incluido.
          </p>
          <p className="plan-pay">Se paga con {ticketsToPayPro(SAMPLE)} entradas extra de {clp(SAMPLE)}</p>
          <div className="plan-tear" />
          <p className="plan-plus">Todo lo de Gratis, y además:</p>
          <List
            items={[
              "Embajadores sin límite, cada uno con su enlace",
              "Códigos de descuento sin límite",
              "Cortesías sin límite",
              "Tu logo en la página del evento",
              "Correos con tu marca",
            ]}
          />
        </section>
      </div>

      <section className="planes-fee" aria-labelledby="cargo">
        <Tido mood="guino" width={84} />
        <div>
          <h2 id="cargo">El cargo es el mismo en los dos planes</h2>
          <p>
            Lo paga quien compra: es el 10% del total. En una entrada de {clp(fees.basePrice)}, el comprador paga {clp(fees.totalAmount)} y tú recibes {clp(fees.basePrice)}.
          </p>
        </div>
      </section>

      <section aria-labelledby="comparar">
        <h2 id="comparar">Compara los planes</h2>
        <table>
          <thead><tr><th scope="col">Función</th><th scope="col">Gratis</th><th scope="col">Pro</th></tr></thead>
          <tbody>
            {PLAN_ROWS.map((r) => (
              <tr key={r.feature}><th scope="row">{r.feature}</th><td>{cell(r.free)}</td><td>{cell(r.pro)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
