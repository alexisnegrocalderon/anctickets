"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { brandInk, messageOf, Ring, useMedia } from "@/components/caja/ui";
import { itemsOf, type Register, type Sale } from "@/lib/register/rules";

export const clockTime = (at: number) => new Date(at).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });

export const Check = () => (
  <svg viewBox="0 0 24 24" width="38%" className="mx-auto" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.6 4.6L19 7.6" /></svg>
);

/** Teclado de números. También se escribe con el teclado del computador. Al completar [length] llama a [onDone]. */
export function Keypad({ length, title, hint, mark, accent, split, footer, onDone }: {
  length: number; title: string; hint?: ReactNode; mark?: string; accent?: string; split?: number; footer?: ReactNode; onDone: (digits: string) => Promise<unknown>;
}) {
  const [digits, setDigits] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const night = useMedia("(prefers-color-scheme: dark)");
  const typed = useRef("");

  const press = async (key: string) => {
    if (busy) return;
    setError(null);
    typed.current = key === "del" ? typed.current.slice(0, -1) : (typed.current + key).slice(0, length);
    setDigits(typed.current);
    if (typed.current.length < length) return;
    setBusy(true);
    try { await onDone(typed.current); } catch (e) { setError(messageOf(e)); }
    typed.current = "";
    setDigits("");
    setBusy(false);
  };
  const latest = useRef(press);
  useEffect(() => { latest.current = press; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) latest.current(e.key);
      else if (e.key === "Backspace") latest.current("del");
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const shown = split && digits ? <span className="codigo-escrito">{digits.slice(0, split).padEnd(split, "·")}<br />{digits.slice(split).padEnd(length - split, "·")}</span> : mark;
  return (
    <div className="teclado">
      <div className="teclado-cabeza">
        <Ring size={156} filled={digits.length / length} ink={accent && brandInk(accent, night)}><strong>{shown}</strong></Ring>
        <h1>{title}</h1>
        <p role={error ? "alert" : undefined} className={error ? "falla" : "muted"}>{busy ? "Revisando…" : error ?? hint}</p>
      </div>
      <div className="teclas">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => <button type="button" key={n} disabled={busy} onClick={() => press(n)}>{n}</button>)}
        <span />
        <button type="button" disabled={busy} onClick={() => press("0")}>0</button>
        <button type="button" disabled={busy} aria-label="Borrar" onClick={() => press("del")}>
          <svg viewBox="0 0 24 24" width="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" className="mx-auto"><path d="M9 5.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9L3 12l6-6.500ZM11.500 9.500l5 5M16.500 9.500l-5 5" /></svg>
        </button>
      </div>
      {footer ? <div className="teclado-pie">{footer}</div> : null}
    </div>
  );
}

/** El papel para retirar en la barra. Solo existe al imprimir. */
export function Voucher({ sale, register, copy }: { sale: Sale; register: Register; copy: boolean }) {
  return (
    <section className="voucher" aria-hidden="true">
      <b>{register.business.name}</b>
      {register.event ? <p>{register.event}</p> : null}
      <p>Voucher de retiro</p>
      {copy ? <b>COPIA: no entregar dos veces</b> : null}
      {register.demo ? <b>DEMO: no es una venta</b> : null}
      <strong>Pedido {sale.number}</strong>
      <p>{clockTime(sale.createdAt)}, {register.point}</p>
      <ul>{itemsOf(sale.lines).map((i) => <li key={i.name}>{i.quantity} x {i.name}</li>)}</ul>
      <p>Preséntalo en la barra.<br />No es boleta.</p>
    </section>
  );
}
