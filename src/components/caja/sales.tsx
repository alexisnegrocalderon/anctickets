"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Tido from "@/components/tido";
import type { PosReport, PosSale } from "@/lib/pos/types";
import { useCaja } from "./shell";
import { call, Dialog, messageOf, money, plural, Remove, Segmented } from "./ui";

const REFRESH = 20_000;
const IDLE = 10 * 60_000; // sin nadie mirando no se consulta: la base también descansa

const shift = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
const nice = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const clockTime = (iso: string) => new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" });
const two = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const at = (hour: number, r: number): [number, number] => {
  const a = (hour / 24) * 2 * Math.PI;
  return [200 + r * Math.sin(a), 200 - r * Math.cos(a)];
};
const wedge = (h: number) => `M${at(h - 0.5, 104)}L${at(h - 0.5, 200)}A200 200 0 0 1 ${at(h + 0.5, 200)}L${at(h + 0.5, 104)}A104 104 0 0 0 ${at(h - 0.5, 104)}Z`;

/** Las 24 horas alrededor, con la medianoche arriba. Tocar una hora muestra lo suyo al centro. */
function Clock({ report }: { report: PosReport }) {
  const [picked, setPicked] = useState<number | null>(null);
  const mouse = useRef(false); // con mouse la hora se elige al pasar; con el dedo, al tocar
  const byHour = new Map(report.hours.map((h) => [h.hour, h]));
  const max = Math.max(1, ...report.hours.map((h) => h.total));
  const shown = picked == null ? null : (byHour.get(picked) ?? { total: 0, count: 0 });
  const toggle = (h: number) => setPicked(picked === h && !mouse.current ? null : h);
  const hover = (type: string, h: number | null) => { mouse.current = type === "mouse"; if (mouse.current) setPicked(h); };
  return (
    <div className={`reloj ${picked == null ? "" : "eligiendo"}`}>
      <div className="groove" />
      <div className="plate" aria-live="polite">
        <span className="muted small">{shown ? `${two(picked!)}:00 a ${two(picked!)}:59` : "Vendido"}</span>
        <strong>{money(shown ? shown.total : report.subtotal)}</strong>
        <span className="muted small">{plural(shown ? shown.count : report.count, "venta", "ventas")}</span>
      </div>
      <svg viewBox="0 0 400 400" role="group" aria-label="Ventas por hora">
        {[0, 6, 12, 18].map((h) => <text key={h} x={at(h, 184.5)[0]} y={at(h, 184.5)[1]}>{two(h)}</text>)}
        {HOURS.map((h) => {
          const hour = byHour.get(h);
          const [x1, y1] = at(h, 112);
          if (!hour) return <circle key={h} className="tick" cx={x1} cy={y1} r="2" />;
          const [x2, y2] = at(h, 112 + Math.max(1, (48 * hour.total) / max));
          return <line key={h} className={`hora ${picked === h ? "on" : ""}`} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
        {HOURS.map((h) => (
          <path
            key={h} className="hit" d={wedge(h)} role="button" tabIndex={byHour.has(h) ? 0 : -1} aria-label={`${two(h)} horas, ${money(byHour.get(h)?.total ?? 0)}`}
            onClick={() => toggle(h)} onPointerEnter={(e) => hover(e.pointerType, h)} onPointerLeave={(e) => hover(e.pointerType, null)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mouse.current = false; toggle(h); } }}
          />
        ))}
      </svg>
    </div>
  );
}

const Totals = ({ title, rows }: { title: string; rows: PosReport["points"] }) => (
  <section>
    <h2>{title}</h2>
    <table>
      <thead><tr><th>Nombre</th><th>Ventas</th><th>Propinas</th><th>Vendido</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td><td>{money(r.tips)}</td><td className="money">{money(r.total)}</td></tr>)}</tbody>
    </table>
  </section>
);

/** Una venta, con la opción de anularla. */
function SaleDetail({ sale, act, canEdit, onClose }: { sale: PosSale; act: (path: string, id: string) => Promise<void>; canEdit: boolean; onClose: () => void }) {
  const total = sale.subtotal + sale.tip;
  return (
    <Dialog title={`Pedido ${sale.number}`} onClose={onClose}>
      <div className="stack" style={{ gap: 18 }}>
        <ul className="lista corta">{sale.lines.map((l) => <li key={l.name}><span className="grow">{l.quantity} x {l.name}</span></li>)}</ul>
        <p>
          <b style={{ fontSize: "1.5rem" }}>{money(total)}</b>{sale.tip > 0 ? <span className="muted"> con {money(sale.tip)} de propina</span> : null}<br />
          <span className="muted small">{clockTime(sale.soldAt)}, {sale.point}, {sale.cashier}{sale.last4 ? `, tarjeta ${sale.last4}` : ""}</span>
        </p>
        {sale.voidedAt ? (
          <p className="note">Anulada a las {clockTime(sale.voidedAt)} por {sale.voidedBy}. {sale.refundedAt ? "El dinero ya se devolvió." : "Falta devolver el dinero."}</p>
        ) : canEdit ? (
          <>
            <p className="muted small">Anular la saca de los totales y devuelve el stock. El dinero no vuelve solo: tienes que devolverlo en Mercado Pago. Pide el voucher, porque con él todavía se puede retirar.</p>
            <Remove label="Anular esta venta" confirm={`Confirmar: anular ${money(total)}`} onConfirm={async () => { await act("sale/void", sale.id); onClose(); }} />
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Lo que falta para vender por primera vez. */
function Steps() {
  const { data } = useCaja();
  const steps = [
    { done: data.products.length > 0, href: "/dashboard/caja/carta", title: "Arma tu carta", hint: "Los productos y precios que verá quien vende." },
    { done: data.cashiers.length > 0, href: "/dashboard/caja/equipo", title: "Agrega a quien vende", hint: "Cada persona entra a la máquina con su PIN." },
    { done: data.devices.length > 0, href: "/dashboard/caja/maquinas", title: "Conecta tu máquina", hint: "Con un código de 8 números." },
  ];
  if (data.role !== "owner" || steps.every((s) => s.done)) return null;
  return (
    <section className="pasos narrow">
      <div className="line" style={{ flexWrap: "nowrap" }}>
        <Tido mood="atento" width={74} className="shrink-0" />
        <div><h2>Tu caja está casi lista</h2><p className="muted small">{plural(steps.filter((s) => !s.done).length, "paso", "pasos")} para vender por primera vez.</p></div>
      </div>
      {steps.map((s, i) => (
        <Link key={s.href} href={s.href} className={s.done ? "hecho" : ""}>
          <i aria-hidden="true">{s.done ? "✓" : i + 1}</i>
          <span className="grow"><b>{s.title}</b>{s.done ? <span className="sr-only">, listo</span> : null}<br /><span className="muted small">{s.hint}</span></span>
        </Link>
      ))}
    </section>
  );
}

type Range = "today" | "yesterday" | "week" | (string & {});
type Loaded = PosReport & { range: Range };

export default function Sales() {
  const { data, change, toast } = useCaja();
  const canEdit = data.role !== "viewer";
  const [range, setRange] = useState<Range>("today");
  const [demo, setDemo] = useState(false);
  const [all, setAll] = useState(false);
  const [report, setReport] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [turn, setTurn] = useState(0); // al anular se vuelve a pedir altiro
  const today = useRef<string | null>(null);

  useEffect(() => {
    let current = true;
    let touched = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const query = () => {
      const day = range === "today" ? null
        : range === "yesterday" ? today.current && shift(today.current, -1)
        : range === "week" ? today.current && shift(today.current, -6) : range;
      return `sales?${new URLSearchParams({ ...(day ? { day } : {}), days: range === "week" ? "7" : "1", demo: demo ? "1" : "0", all: all ? "1" : "0" })}`;
    };
    const refresh = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      if (Date.now() - touched > IDLE) return setPaused(true);
      try {
        const next = await call<PosReport>(query());
        if (!current) return;
        today.current = next.today;
        setReport({ ...next, range });
        setError(null);
      } catch (e) {
        if (!current) return;
        setError(messageOf(e));
      }
      timer = setTimeout(refresh, REFRESH);
    };
    const wake = () => {
      const was = Date.now() - touched > IDLE;
      touched = Date.now();
      if (was) { setPaused(false); refresh(); }
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    addEventListener("pointerdown", wake);
    return () => { current = false; clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); removeEventListener("pointerdown", wake); };
  }, [range, demo, all, turn]);

  const act = async (path: string, id: string) => {
    await change(path, { id });
    toast(path === "sale/void" ? "Venta anulada. Falta devolver el dinero." : "Devolución anotada");
    setTurn((n) => n + 1);
  };

  if (!report) return <p className={error ? "falla" : "muted"}>{error ?? "Cargando ventas…"}</p>;
  const sale = open && report.last.find((s) => s.id === open);
  const custom = !["today", "yesterday", "week"].includes(range);
  const subtitle = report.days === 7 ? "Últimos 7 días" : nice(report.day);
  const start = data.role === "owner" && report.last.length === 0 && range === "today" && !(data.products.length && data.cashiers.length && data.devices.length);

  return (
    <>
      <div className="head">
        <div><h1>Ventas</h1><p className="muted small mt-1">{subtitle[0].toUpperCase() + subtitle.slice(1)}. {report.days === 1 ? "Cada jornada va de 8:00 a 8:00." : ""}</p></div>
        <div className="line">
          <Segmented<Range> label="Período" value={range} onChange={setRange} options={[["today", "Hoy"], ["yesterday", "Ayer"], ["week", "7 días"]]} />
          <input className="pick" type="date" aria-label="Elegir otro día" max={report.today} value={custom ? range : ""} onChange={(e) => e.target.value && setRange(e.target.value)} />
          {report.hasDemo ? <Segmented label="Tipo de ventas" value={demo} onChange={setDemo} options={[[false, "Reales"], [true, "Demo"]]} /> : null}
        </div>
      </div>
      {error ? <p className="note mb-6" role="alert">{error} Lo que ves es lo último que llegó.</p> : null}
      {paused ? <p className="muted mb-6">Actualización en pausa. Toca la pantalla para seguir.</p> : null}
      {start ? <Steps /> : (
        <div className="ventas">
          <div className="stack">
            <Clock report={report} key={`${report.range}${demo}`} />
            <div className="grid gap-3 text-center">
              <p>Propinas <b>{money(report.tips)}</b>{report.count > 0 ? <><span className="muted">, promedio por venta </span><b>{money(Math.round(report.subtotal / report.count))}</b></> : null}</p>
              {report.voided.count > 0 ? <p><span className="muted">Aparte, {plural(report.voided.count, "venta anulada", "ventas anuladas")} por</span> <b>{money(report.voided.total)}</b></p> : null}
              {report.picked > 0 ? <p>Retirados en la barra <b>{report.picked}</b> <span className="muted">de {plural(report.count, "pedido", "pedidos")}</span></p> : null}
            </div>
            {report.hours.length > 0 ? (
              <>
                <details>
                  <summary>Ver las horas en una tabla</summary>
                  <table>
                    <thead><tr><th>Hora</th><th>Ventas</th><th>Vendido</th></tr></thead>
                    <tbody>{[...report.hours].sort((a, b) => ((a.hour + 16) % 24) - ((b.hour + 16) % 24)).map((h) => <tr key={h.hour}><td>{two(h.hour)}:00</td><td>{h.count}</td><td className="money">{money(h.total)}</td></tr>)}</tbody>
                  </table>
                </details>
                <Totals title="Por punto de venta" rows={report.points} />
                <Totals title="Por cajero o cajera" rows={report.cashiers} />
              </>
            ) : null}
          </div>
          <div className="stack">
            {report.refunds.length > 0 ? (
              <section>
                <h2>Falta devolver el dinero</h2>
                <p className="muted small mb-3">Son ventas anuladas de cualquier día. Devuelve cada una en Mercado Pago y después márcala aquí.</p>
                <ul className="lista">{report.refunds.map((r) => (
                  <li key={r.id}>
                    <span className="grow"><b>{money(r.total)}</b>, pedido {r.number} de {r.point}<br />
                      <span className="muted small">{shortDay(r.soldAt)} a las {clockTime(r.soldAt)}{r.payment === "CASH" ? ", en efectivo" : `, tarjeta ${r.last4 ?? "sin dato"}`}{r.reference ? `, operación ${r.reference}` : ""}. Anuló {r.voidedBy}.</span></span>
                    {canEdit ? <Remove label="Ya la devolví" confirm="Confirmar" plain onConfirm={() => act("sale/refunded", r.id)} /> : null}
                  </li>
                ))}</ul>
              </section>
            ) : null}
            {report.last.length === 0 ? (
              <div className="vacio">
                <p>{demo ? "No hay ventas de demostración en este período." : "Todavía no hay ventas en este período. Aparecen aquí apenas se cobra en una máquina."}</p>
                {data.role === "owner" && !data.devices.length ? <Link className="boton inline-flex items-center" href="/dashboard/caja/maquinas">Conectar una máquina</Link> : null}
              </div>
            ) : (
              <>
                {report.repeated.length > 0 ? (
                  <section>
                    <h2>Entregados dos veces</h2>
                    <p className="muted small mb-3">Pasa cuando dos barras entregan el mismo voucher sin internet. Puede ser una copia del voucher.</p>
                    <ul className="lista">{report.repeated.map((r) => <li key={r.secondAt}><span className="grow">Pedido {r.number} de {r.point}<br /><span className="muted small">{clockTime(r.firstAt)} en {r.firstPlace}, y otra vez {clockTime(r.secondAt)} en {r.secondPlace}</span></span></li>)}</ul>
                  </section>
                ) : null}
                {report.low.length > 0 ? (
                  <section><h2>Por agotarse</h2><ul className="lista corta">{report.low.map((p) => <li key={p.name}><span className="grow">{p.name}</span><span className="tag">{p.stock > 0 ? `Quedan ${p.stock}` : p.stock === 0 ? "Agotado" : `Agotado, ${-p.stock} de más`}</span></li>)}</ul></section>
                ) : null}
                {report.promos.length > 0 ? (
                  <section><h2>Promociones</h2><ul className="lista corta">{report.promos.map((p) => <li key={p.name}><span className="grow">{p.name} <span className="muted">x {p.quantity}</span></span><span className="muted">{money(p.discount)} de descuento</span></li>)}</ul></section>
                ) : null}
                {report.products.length > 0 ? (
                  <section>
                    <h2>Lo más vendido</h2>
                    <ul className="top">{report.products.map((p) => (
                      <li key={p.name}><span className="grow">{p.name} <span className="muted">x {p.quantity}</span></span><span className="money">{money(p.total)}</span>
                        <div className="track" aria-hidden="true"><i style={{ width: `${(100 * p.total) / Math.max(1, report.products[0].total)}%` }} /></div></li>
                    ))}</ul>
                  </section>
                ) : null}
                <section>
                  <h2>Últimas ventas</h2>
                  <ul className="lista">{report.last.map((s) => (
                    <li key={s.id}>
                      <button type="button" className={`venta ${s.voidedAt ? "anulada" : ""}`} onClick={() => setOpen(s.id)}>
                        <span className="muted">{clockTime(s.soldAt)}</span>
                        <span className="grow">{s.voidedAt ? <span className="tag">Anulada </span> : null}{s.lines.map((l) => `${l.quantity} ${l.name}`).join(", ")}<br />
                          <span className="muted small">{s.point}, {s.cashier}, pedido {s.number}{s.last4 ? `, tarjeta ${s.last4}` : ""}{s.pickedAt ? `, retirado ${clockTime(s.pickedAt)}` : ""}</span></span>
                        <span className="money">{money(s.subtotal)}{s.tip > 0 ? <><br /><span className="muted small">+ {money(s.tip)}</span></> : null}</span>
                      </button>
                    </li>
                  ))}</ul>
                  {!all && report.last.length === 25 ? <button type="button" className="enlace" onClick={() => setAll(true)}>Ver todas las ventas</button> : null}
                </section>
              </>
            )}
          </div>
        </div>
      )}
      {sale ? <SaleDetail sale={sale} canEdit={canEdit} act={act} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
