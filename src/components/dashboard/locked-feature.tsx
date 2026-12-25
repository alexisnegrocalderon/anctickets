/** Una función de los planes pagados, con candado: se ve cómo es, pero no se puede usar. */
import Link from "next/link";
import SalesClockCard from "@/components/dashboard/sales-clock";
import { LockIcon } from "@/components/dashboard/lock-icon";
import NotifyButton from "@/components/dashboard/notify-button";
import { LOCKED, LOCKED_IDS, type LockedId } from "@/lib/plan-access";
import { PAID_PLANS } from "@/lib/plans";
import { clp, type SalesClock } from "@/lib/producer-home";
import "./locked-feature.css";

// Datos inventados: siempre van con la etiqueta "Ejemplo".
const HOURS = ([[21, 60], [22, 190], [23, 260], [0, 310], [1, 240], [2, 150], [3, 70]] as const).map(([hour, k]) => ({ hour, tickets: 0, bar: k * 1000, count: k / 10 }));
const NIGHT = { tickets: 0, bar: 1_280_000, count: 128, hours: HOURS };
const SAMPLE: SalesClock = {
  today: NIGHT,
  week: NIGHT,
  days: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((weekday, i) => ({ key: weekday, weekday, total: [0, 0, 0, 0, 240, 610, 430][i] })),
};
const ROWS: Record<Exclude<LockedId, "caja">, [string, string, string][]> = {
  maquinas: [["Barra 1", "2 piscolas, 1 bebida", "Voucher impreso"], ["Barra 2", "1 gin tonic", "Pago aprobado"], ["Terraza", "3 cervezas", "Esperando tarjeta"]],
  guardarropia: [["N.º 41", "Chaqueta negra", "Guardada"], ["N.º 40", "Mochila y casco", "Guardada"], ["N.º 39", "Abrigo beige", "Entregada"]],
  cocina: [["Pedido 18", "2 hamburguesas, 1 papas", "En preparación"], ["Pedido 17", "1 pizza", "Hace 6 min"], ["Pedido 16", "3 completos", "Listo"]],
};

export default function LockedFeature({ id, wanted }: { id: LockedId; wanted: boolean }) {
  const feature = LOCKED[id];
  const plan = PAID_PLANS.find((p) => p.id === feature.plan)!;
  return (
    <div className="candado">
      <header>
        <p className="candado-plan"><LockIcon className="h-4 w-4" />{feature.label}, en el plan {plan.name}</p>
        <h1>{feature.title}</h1>
        <p>{feature.text}</p>
      </header>

      <div className="candado-vista">
        <div inert aria-hidden="true">
          {id === "caja" ? <SalesClockCard clock={SAMPLE} change={null} /> : (
            <ul className="lg">
              {ROWS[id].map(([a, b, c]) => <li key={a}><b>{a}</b><span>{b}</span><span>{c}</span></li>)}
            </ul>
          )}
        </div>
        <p className="candado-sello"><LockIcon />Se abre con el plan {plan.name}</p>
        <span className="candado-ejemplo">Ejemplo</span>
      </div>

      <div className="candado-pie">
        <ul>{feature.points.map((p) => <li key={p}>{p}</li>)}</ul>
        <div>
          <p>Muy pronto. Plan {plan.name}: <b>{clp(plan.eventPrice)}</b> por evento o <b>{clp(plan.monthPrice)}</b> al mes.</p>
          <div className="candado-botones">
            <NotifyButton feature={feature.interest} initial={wanted} />
            <Link href="/planes" className="candado-planes">Ver los planes</Link>
          </div>
        </div>
      </div>

      <nav aria-label="Más funciones de los planes pagados">
        <h2>También con los planes pagados</h2>
        <ul>
          {LOCKED_IDS.filter((x) => x !== id).map((x) => (
            <li key={x}>
              <Link href={x === "caja" ? "/dashboard/caja" : `/dashboard/planes/${x}`} className="lg">
                <LockIcon className="h-5 w-5" />
                <span><b>{LOCKED[x].label}</b>Plan {LOCKED[x].plan === "caja" ? "Caja" : "Full"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
