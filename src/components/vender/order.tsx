"use client";

/** El pedido y su cobro. En pantallas anchas vive al lado de la carta; en el celular la cubre. */
import { useState } from "react";
import { messageOf, money, plural, Ring, Segmented } from "@/components/caja/ui";
import { browserStore } from "@/lib/register/browser";
import * as rules from "@/lib/register/rules";
import type { Payment, Sale } from "@/lib/register/rules";
import type { State } from "@/lib/register/store";
import { Check } from "./pieces";

export type Step = "order" | "cash" | "card" | "done";
export type Paid = { sale: Sale; change: number };

export default function Order({ state, left, step, setStep, paid, setPaid, onBack, onPrint }: {
  state: State; left: Map<string, number>; step: Step; setStep: (step: Step) => void;
  paid: Paid | null; setPaid: (paid: Paid) => void; onBack: () => void; onPrint: (sale: Sale, copy: boolean) => void;
}) {
  const store = browserStore();
  const [received, setReceived] = useState("");
  const [printed, setPrinted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cart } = state;
  const subtotal = rules.subtotalOf(cart);
  const tip = rules.tipFor(subtotal, state.tip);
  const total = subtotal + tip;
  const short = rules.shortage(cart, left);

  const go = (next: Step) => { setError(null); setReceived(""); setStep(next); if (next !== "order") store.refresh(); };
  const pay = (payment: Payment, change: number) => {
    try {
      setPaid({ sale: store.pay(payment, total), change });
      setPrinted(false);
      go("done");
    } catch (e) {
      setError(`${messageOf(e)} La venta no quedó anotada.`);
    }
  };

  if (step === "done" && paid) {
    return (
      <div className="pedido listo">
        <Ring size={188} filled={1}><Check /></Ring>
        <div>
          <h2>Pagado</h2>
          <p className="muted">{money(paid.sale.total)} {paid.sale.payment === "CASH" ? "en efectivo" : "con tarjeta"}</p>
        </div>
        {paid.change > 0 ? <p className="vuelto"><span>Vuelto</span><b>{money(paid.change)}</b></p> : null}
        <div className="entregar">
          <p className="muted small">Pedido {paid.sale.number}</p>
          <ul>{rules.itemsOf(paid.sale.lines).map((i) => <li key={i.name}><b>{i.quantity}</b> {i.name}</li>)}</ul>
        </div>
        <div className="pie">
          <button type="button" className="boton" onClick={() => { onPrint(paid.sale, printed); setPrinted(true); }}>{printed ? "Imprimir otra vez" : "Imprimir voucher"}</button>
          <button type="button" className="boton main" onClick={onBack} autoFocus>Nueva venta</button>
        </div>
      </div>
    );
  }

  if (step === "cash" || step === "card") {
    const given = Number(received || 0);
    const enough = !received || given >= total;
    return (
      <form className="pedido" onSubmit={(e) => { e.preventDefault(); if (!short && enough) pay(step === "cash" ? "CASH" : "CARD", step === "cash" && received ? given - total : 0); }}>
        <header><button type="button" className="volver" aria-label="Volver al pedido" onClick={() => go("order")}>‹</button><h2>{step === "cash" ? "Efectivo" : "Tarjeta"}</h2></header>
        <div className="cobro">
          <p className="muted">{step === "cash" ? "Total a pagar" : "Cobra en tu máquina de pago"}</p>
          <p className="grande">{money(total)}</p>
          {step === "cash" ? (
            <>
              <label className="campo">¿Con cuánto paga?
                <input inputMode="numeric" autoComplete="off" placeholder="Opcional" value={received ? money(given) : ""} onChange={(e) => setReceived(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8))} />
              </label>
              <div className="billetes">{rules.cashOptions(total).map((n) => <button type="button" key={n} className="boton" aria-pressed={given === n} onClick={() => setReceived(String(n))}>{money(n)}</button>)}</div>
              {received ? enough ? <p className="vuelto"><span>Vuelto</span><b>{money(given - total)}</b></p> : <p className="falla">Faltan {money(total - given)}</p> : null}
            </>
          ) : <p className="muted">Cuando la máquina diga que se aprobó, confírmalo aquí. TIDO todavía no se conecta con ella.</p>}
        </div>
        <div className="pie">
          {short || error ? <p className="falla" role="alert">{error ?? short}</p> : null}
          <button type="submit" className="boton main" disabled={!!short || !enough || !cart.length}>{step === "cash" ? "Confirmar pago" : "Pago aprobado"}</button>
        </div>
      </form>
    );
  }

  return (
    <div className="pedido">
      <header>
        <button type="button" className="volver solo-celular" aria-label="Volver a la carta" onClick={onBack}>‹</button>
        <h2>Pedido</h2>
        {cart.length ? <button type="button" className="enlace" onClick={() => { store.clear(); onBack(); }}>Vaciar</button> : null}
      </header>
      {cart.length ? (
        <ul className="lineas">{cart.map((line) => {
          const { product, quantity } = line;
          const free = rules.freeOf(line);
          return (
            <li key={product.id}>
              <span className="grow"><b>{product.name}</b><br /><span className="muted small">{money(rules.amountOf(line))}{free ? `, ${plural(free, "gratis", "gratis")}` : ""}</span></span>
              <button type="button" className="mas" aria-label={`Quitar ${product.name}`} onClick={() => store.remove(product.id)}>−</button>
              <span className="cuantos">{quantity}</span>
              <button type="button" className="mas" aria-label={`Agregar ${product.name}`} disabled={(left.get(product.id) ?? Infinity) <= quantity} onClick={() => store.add(product.id)}>+</button>
            </li>
          );
        })}</ul>
      ) : <p className="nada muted">Toca un producto para empezar.</p>}
      <div className="pie">
        {cart.length ? <Segmented label="Propina" value={String(state.tip)} onChange={(v) => store.setTip(Number(v))} options={[["0", "Sin propina"], ["10", "10%"], ["15", "15%"]]} /> : null}
        <p className="total"><span>Total{tip ? <span className="muted small"><br />Incluye {money(tip)} de propina</span> : null}</span><b>{money(total)}</b></p>
        {short ? <p className="falla" role="alert">{short}</p> : null}
        <div className="pagar">
          <button type="button" className="boton main" disabled={!cart.length || !!short} onClick={() => go("cash")}>Efectivo</button>
          <button type="button" className="boton main" disabled={!cart.length || !!short} onClick={() => go("card")}>Tarjeta</button>
        </div>
      </div>
    </div>
  );
}
