"use client";

/** Las ventas del turno, anular una y cerrar. */
import { useState } from "react";
import { Dialog, messageOf, money, plural, Remove } from "@/components/caja/ui";
import { browserStore } from "@/lib/register/browser";
import { itemsOf, totalsOf, type Sale } from "@/lib/register/rules";
import { pendingOf, shiftOf, type State } from "@/lib/register/store";
import { clockTime } from "./pieces";

function SaleView({ sale, demo, onPrint }: { sale: Sale; demo: boolean; onPrint: (sale: Sale, copy: boolean) => void }) {
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack" style={{ gap: 18 }}>
      <ul className="lista corta">{itemsOf(sale.lines).map((i) => <li key={i.name}>{i.quantity} x {i.name}</li>)}</ul>
      <p><b className="text-2xl">{money(sale.total)}</b><br />
        <span className="muted small">{clockTime(sale.createdAt)}, {sale.cashier}, {sale.payment === "CASH" ? "efectivo" : "tarjeta"}{sale.synced ? "" : ", por subir"}</span></p>
      {sale.voided ? (
        <p className="note">Anulada por {sale.voided.by}. {demo ? "" : sale.payment === "CASH" ? `Devuelve ${money(sale.total)} en efectivo.` : "Devuelve el dinero desde tu máquina de pago."}</p>
      ) : asking ? (
        <form onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setError(null);
          try { await browserStore().void(sale.id, pin); } catch (x) { setError(messageOf(x)); }
          setBusy(false); setPin("");
        }}>
          <label className="campo">PIN de quien puede anular
            <input type="password" inputMode="numeric" autoComplete="off" autoFocus maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
          </label>
          {error ? <p className="falla" role="alert">{error}</p> : null}
          <button type="submit" className="boton main" disabled={busy || pin.length < 4}>{busy ? "Anulando…" : `Anular ${money(sale.total)}`}</button>
        </form>
      ) : (
        <div className="acciones">
          <button type="button" className="boton danger" onClick={() => setAsking(true)}>Anular</button>
          <button type="button" className="boton" onClick={() => onPrint(sale, true)}>Imprimir copia</button>
        </div>
      )}
    </div>
  );
}

export default function Shift({ state, onClose, onPrint }: { state: State; onClose: () => void; onPrint: (sale: Sale, copy: boolean) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const sales = shiftOf(state);
  const sale = sales.find((s) => s.id === open);
  const totals = totalsOf(sales);
  const waiting = pendingOf(state).length;
  if (sale) {
    return (
      <Dialog key={sale.id} title={`Pedido ${sale.number}`} onClose={() => setOpen(null)}>
        <SaleView sale={sale} demo={state.register!.demo} onPrint={onPrint} />
      </Dialog>
    );
  }
  return (
    <Dialog key="turno" title="Turno" onClose={onClose}>
      <div className="stack" style={{ gap: 20 }}>
        <dl className="cierre">
          <div><dt>Efectivo</dt><dd>{money(totals.cash)}</dd></div>
          <div><dt>Tarjeta</dt><dd>{money(totals.card)}</dd></div>
          {totals.tips ? <div><dt className="muted">De eso, propinas</dt><dd className="muted">{money(totals.tips)}</dd></div> : null}
          <div className="suma"><dt>Total<br /><span className="muted small">{plural(totals.count, "venta", "ventas")}{totals.voided ? `, ${plural(totals.voided, "anulada", "anuladas")}` : ""}</span></dt><dd>{money(totals.total)}</dd></div>
        </dl>
        {sales.length ? (
          <ul className="lista del-turno">{sales.toReversed().map((s) => (
            <li key={s.id}><button type="button" className={`venta ${s.voided ? "anulada" : ""}`} onClick={() => setOpen(s.id)}>
              <span className="grow">{itemsOf(s.lines).map((i) => `${i.quantity} ${i.name}`).join(", ")}<br />
                <span className="muted small">{clockTime(s.createdAt)}, pedido {s.number}{s.voided ? ", anulada" : s.synced ? "" : ", por subir"}</span></span>
              <span className="money">{money(s.total)}</span>
            </button></li>
          ))}</ul>
        ) : <p className="muted">Todavía no hay ventas en este turno.</p>}
        {waiting ? <p className="note">{plural(waiting, "venta espera", "ventas esperan")} internet para subir. No borres los datos del navegador.</p> : null}
        <div className="acciones">
          <button type="button" className="boton" onClick={() => { browserStore().lock(); onClose(); }}>Cambiar persona</button>
          <Remove label="Cerrar turno" confirm="Confirmar cierre" plain onConfirm={async () => { browserStore().closeShift(); onClose(); }} />
        </div>
        <p className="muted small">Al cerrar, la cuenta parte de cero. Las ventas quedan en el panel.</p>
      </div>
    </Dialog>
  );
}
