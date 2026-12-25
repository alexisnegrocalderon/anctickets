"use client";

/** Inicio del panel: lo vendido por hora, entradas y barra juntas. Tocar una hora la muestra al centro. */
import { useRef, useState } from "react";
import { at, HOURS, two, wedge } from "@/lib/clock-dial";
import { clp, type SalesClock } from "@/lib/producer-home";
import "./sales-clock.css";

// El trazo se dibuja en centésimas: así el servidor y el navegador escriben el mismo número.
const point = (h: number, r: number) => at(h, r).map((n) => n.toFixed(2)) as [string, string];
const zone = (h: number) => wedge(h).replace(/-?\d+\.\d+/g, (n) => Number(n).toFixed(2));

export default function SalesClockCard({ clock, change }: { clock: SalesClock; change: number | null }) {
  const [range, setRange] = useState<"today" | "week">("week");
  const [picked, setPicked] = useState<number | null>(null);
  const mouse = useRef(false); // con mouse la hora se elige al pasar; con el dedo, al tocar
  const period = clock[range];
  const byHour = new Map(period.hours.map((h) => [h.hour, h]));
  const max = Math.max(1, ...period.hours.map((h) => h.tickets + h.bar));
  const shown = picked === null ? period : (byHour.get(picked) ?? { tickets: 0, bar: 0, count: 0 });
  const best = period.hours.reduce<(typeof period.hours)[number] | null>((a, h) => (!a || h.tickets + h.bar > a.tickets + a.bar ? h : a), null);
  const topDay = Math.max(1, ...clock.days.map((d) => d.total));
  const hasBar = clock.week.bar > 0;

  const toggle = (h: number) => setPicked(picked === h && !mouse.current ? null : h);
  const hover = (type: string, h: number | null) => {
    mouse.current = type === "mouse";
    if (mouse.current) setPicked(h);
  };

  return (
    <section className="lg reloj-inicio" aria-labelledby="reloj-titulo">
      <div className={`ri-dial ${picked === null ? "" : "is-picking"}`}>
        <div className="ri-groove" />
        <div className="ri-plate" aria-live="polite">
          <span>{picked === null ? "Vendido" : `${two(picked)}:00 a ${two(picked)}:59`}</span>
          <strong>{clp(shown.tickets + shown.bar)}</strong>
          <span>{shown.count === 1 ? "1 venta" : `${shown.count} ventas`}</span>
        </div>
        <svg viewBox="0 0 400 400" role="group" aria-label="Ventas por hora">
          {[0, 6, 12, 18].map((h) => {
            const [x, y] = point(h, 184.5);
            return <text key={h} x={x} y={y}>{two(h)}</text>;
          })}
          {HOURS.map((h) => {
            const hour = byHour.get(h);
            const [x1, y1] = point(h, 112);
            if (!hour) return <circle key={h} className="ri-tick" cx={x1} cy={y1} r="2" />;
            const total = hour.tickets + hour.bar;
            const [x2, y2] = point(h, 112 + Math.max(1, (48 * total) / max));
            const [x3, y3] = point(h, 112 + Math.max(1, (48 * hour.tickets) / max));
            return (
              <g key={h} className={`ri-hour ${picked === h ? "on" : ""}`}>
                {hour.bar > 0 ? <line className="ri-bar" x1={x1} y1={y1} x2={x2} y2={y2} /> : null}
                {hour.tickets > 0 ? <line className="ri-tickets" x1={x1} y1={y1} x2={x3} y2={y3} /> : null}
              </g>
            );
          })}
          {HOURS.map((h) => (
            <path
              key={h}
              className="ri-hit"
              d={zone(h)}
              role="button"
              tabIndex={byHour.has(h) ? 0 : -1}
              aria-label={`${two(h)} horas, ${clp((byHour.get(h)?.tickets ?? 0) + (byHour.get(h)?.bar ?? 0))}`}
              onClick={() => toggle(h)}
              onPointerEnter={(e) => hover(e.pointerType, h)}
              onPointerLeave={(e) => hover(e.pointerType, null)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                mouse.current = false;
                toggle(h);
              }}
            />
          ))}
        </svg>
      </div>

      <div className="ri-side">
        <div className="ri-head">
          <h2 id="reloj-titulo">Ventas por hora</h2>
          <div className="ri-range" role="group" aria-label="Período">
            {([["today", "Hoy"], ["week", "7 días"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={range === id} onClick={() => { setRange(id); setPicked(null); }}>{label}</button>
            ))}
          </div>
        </div>

        {hasBar ? (
          <dl className="ri-split">
            <div><dt><i className="ri-dot-tickets" />Entradas</dt><dd>{clp(shown.tickets)}</dd></div>
            <div><dt><i className="ri-dot-bar" />Barra</dt><dd>{clp(shown.bar)}</dd></div>
          </dl>
        ) : null}

        <p className="ri-note">
          {best ? (
            <>Tu mejor hora: <b>{two(best.hour)}:00</b>, con {clp(best.tickets + best.bar)}.</>
          ) : range === "today" ? "Todavía no hay ventas hoy." : "Aún no hay ventas esta semana. Aquí verás a qué hora te compran."}
          {range === "week" && change !== null ? <> {change === 0 ? "Igual que" : `${Math.abs(change)}% ${change > 0 ? "más" : "menos"} que`} la semana pasada.</> : null}
        </p>

        <ol className="ri-days" aria-label="Ventas por día">
          {clock.days.map((d, i) => (
            <li key={d.key} className={i === 6 ? "is-today" : ""}>
              <span className="sr-only">{d.weekday}: {clp(d.total)}</span>
              <span className="ri-day" aria-hidden="true"><i style={{ height: d.total > 0 ? `${Math.max(8, (d.total / topDay) * 100)}%` : "4px" }} /></span>
              <span aria-hidden="true">{i === 6 ? "Hoy" : d.weekday}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
