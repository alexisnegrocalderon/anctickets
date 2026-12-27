"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { money, plural, Segmented } from "@/components/caja/ui";
import Tido from "@/components/tido";
import { browserStore, useRegister } from "@/lib/register/browser";
import * as rules from "@/lib/register/rules";
import type { Register, Sale } from "@/lib/register/rules";
import { pendingOf, type State } from "@/lib/register/store";
import Order, { type Paid, type Step } from "./order";
import { Keypad, Voucher } from "./pieces";
import Shift from "./shift";
import "@/components/caja/caja.css";
import "./vender.css";

const TICK = 15_000;

/** El reloj de la caja: cada tanto sube lo pendiente y revisa si empezó o terminó una promoción. */
function useClock() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const store = browserStore();
    const tick = () => { setNow(Date.now()); store.tick(!document.hidden); };
    const wake = () => { if (!document.hidden) { setNow(Date.now()); store.wake(); } };
    wake();
    const timer = setInterval(tick, TICK);
    addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(timer); removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return now;
}

/** El panel puede mandar el código en el enlace (después de #, que nunca llega a un servidor). */
function Connect({ state }: { state: State }) {
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    const code = location.hash.match(/^#(\d{8})$/)?.[1];
    if (!code) return;
    history.replaceState(null, "", location.pathname);
    browserStore().pair(code).catch((e: Error) => setFailed(e.message));
  }, []);
  const waiting = pendingOf(state).length;
  return (
    <Keypad
      length={8} split={4} title="Conecta esta caja" mark="TIDO"
      hint={failed ?? "En tu panel, abre Caja, entra a Máquinas y toca Conectar. Escribe aquí el código."}
      onDone={(code) => browserStore().pair(code)}
      footer={<>
        {waiting ? <p className="note">Hay {plural(waiting, "venta", "ventas")} sin subir en este equipo. Conéctalo al mismo negocio y suben solas.</p> : null}
        <Link href="/dashboard/caja/maquinas" className="enlace">Ir a mi panel</Link>
      </>}
    />
  );
}

function Pin({ register }: { register: Register }) {
  if (!register.cashiers.length) {
    return (
      <div className="espera">
        <Tido mood="atento" width={120} />
        <h1>Falta quien venda</h1>
        <p className="muted">Agrega en el panel, en Equipo, a las personas que van a vender. Cada una entra con su PIN.</p>
        <Link href="/dashboard/caja/equipo" className="boton main inline-flex items-center">Ir a Equipo</Link>
        <button type="button" className="enlace" onClick={() => browserStore().sync()}>Ya las agregué</button>
      </div>
    );
  }
  return (
    <Keypad
      length={4} title="Ingresa tu PIN" mark={register.business.initials} accent={register.business.accent}
      hint={<>{register.point}{register.event ? `, ${register.event}` : ""}{register.demo ? <span className="tag"><br />Demo: las ventas no cuentan</span> : null}</>}
      onDone={(pin) => browserStore().enter(pin)}
    />
  );
}

function Status({ state }: { state: State }) {
  const waiting = pendingOf(state).length;
  if (state.online && !waiting) return null;
  return <p className="estado" role="status">{state.online ? "Subiendo" : "Sin internet"}{waiting ? `, ${plural(waiting, "venta", "ventas")} por subir` : ", puedes seguir vendiendo"}</p>;
}

const ALL = "";

const CartIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 3h3l2.6 12.2h10.8L21 7H6" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" />
  </svg>
);

function Till({ state, register, now, onPrint }: { state: State; register: Register; now: number; onPrint: (sale: Sale, copy: boolean) => void }) {
  const [category, setCategory] = useState(ALL);
  const [step, setStep] = useState<Step>("order");
  const [paid, setPaid] = useState<Paid | null>(null);
  const [open, setOpen] = useState(false); // en el celular: el pedido cubre la carta
  const [shift, setShift] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const active = useMemo(() => rules.activePromos(register, now), [register, now]);
  const left = useMemo(() => rules.stockLeft(register, state.sales), [register, state.sales]);
  const { cart } = state;

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(timer);
  }, [note]);

  const categories = register.categories.filter((c) => register.products.some((p) => p.categoryId === c.id));
  const shown = categories.some((c) => c.id === category) ? category : ALL;
  const back = () => { setStep("order"); setOpen(false); };
  const add = (id: string) => { setStep("order"); setNote(browserStore().add(id)); };
  const remove = (id: string) => { setStep("order"); setNote(null); browserStore().remove(id); };
  const offers = rules.describe(active);

  return (
    <div className={`mostrador ${open ? "abierto" : ""}`}>
      <section className="carta-venta" inert={open || undefined}>
        <header className="arriba">
          <div className="grow">
            <h1>{state.cashier}</h1>
            <p className="muted small">{register.point}{register.event ? `, ${register.event}` : ""}</p>
          </div>
          <button type="button" className="boton" onClick={() => setShift(true)}>Turno</button>
        </header>
        <Status state={state} />
        {register.demo ? <p className="tag">Demo: las ventas no cuentan</p> : null}
        {offers ? <p className="oferta">{offers}</p> : null}
        {categories.length > 1 ? <Segmented label="Categoría" value={shown} onChange={setCategory} options={[[ALL, "Todo"], ...categories.map((c): [string, string] => [c.id, c.name])]} /> : null}
        <div className="productos" data-lenis-prevent>
          {register.products.length ? categories.filter((c) => shown === ALL || c.id === shown).map((c) => (
            <section key={c.id} aria-label={c.name}>
              {shown === ALL && categories.length > 1 ? <h2 className="muted">{c.name}</h2> : null}
              <ul className="lista-productos">{register.products.filter((p) => p.categoryId === c.id).map((p) => {
                const product = rules.priced(p, active);
                const n = rules.quantityOf(cart, p.id);
                const rest = left.get(p.id);
                const out = rest !== undefined && rest <= 0;
                return (
                  <li key={p.id} className={`producto ${n ? "elegido" : ""}`}>
                    <button type="button" className="info" disabled={out && !n} onClick={() => add(p.id)}>
                      <b>{p.name}</b>
                      <span className={product.offer ? "rebajado" : "muted"}>{money(product.price)}{product.offer?.twoForOne ? " 2x1" : product.offer ? <s className="muted">{money(p.price)}</s> : null}</span>
                      {out ? <span className="tag">Agotado</span> : rest !== undefined && rest <= 10 ? <span className="tag">{rest === 1 ? "Queda 1" : `Quedan ${rest}`}</span> : null}
                    </button>
                    {n ? <>
                      <button type="button" className="mas" aria-label={`Quitar ${p.name}`} onClick={() => remove(p.id)}>−</button>
                      <span className="cuantos">{n}</span>
                    </> : null}
                    <button type="button" className="mas" aria-label={`Agregar ${p.name}`} disabled={rest !== undefined && rest <= n} onClick={() => add(p.id)}>+</button>
                  </li>
                );
              })}</ul>
            </section>
          )) : <div className="espera"><Tido mood="atento" width={100} /><h2>Tu carta está vacía</h2><p className="muted">Agrega productos en el panel, en Carta. Aparecen aquí solos.</p></div>}
        </div>
        <button type="button" className="boton main barra-cobrar" disabled={!cart.length} onClick={() => { setStep("order"); setOpen(true); }}>
          <span className="bolsa">
            <CartIcon />
            {cart.length ? <i aria-hidden="true">{rules.countOf(cart)}</i> : null}
          </span>
          {cart.length ? `Ver carrito · ${money(rules.subtotalOf(cart))}` : "Carrito vacío"}
        </button>
      </section>
      <aside aria-label="Carrito" data-lenis-prevent><Order state={state} left={left} step={step} setStep={setStep} paid={paid} setPaid={setPaid} onBack={back} onPrint={onPrint} /></aside>
      {note ? <div className="aviso" role="status">{note}</div> : null}
      {shift ? <Shift state={state} onClose={() => setShift(false)} onPrint={onPrint} /> : null}
    </div>
  );
}

export default function Vender() {
  const state = useRegister();
  const now = useClock();
  const [paper, setPaper] = useState<{ sale: Sale; copy: boolean } | null>(null);
  const { register } = state;
  const print = (sale: Sale, copy: boolean) => { flushSync(() => setPaper({ sale, copy })); window.print(); };
  return (
    <>
      <main className="caja vender">
        {!state.ready || !now ? <div className="espera" role="status"><Tido mood="piensa" width={96} /><span className="sr-only">Abriendo la caja</span></div>
          : !register ? <Connect state={state} />
          : !state.cashier ? <Pin register={register} />
          : <Till state={state} register={register} now={now} onPrint={print} />}
      </main>
      {paper && register ? <Voucher sale={paper.sale} copy={paper.copy} register={register} /> : null}
    </>
  );
}
