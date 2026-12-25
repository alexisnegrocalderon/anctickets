"use client";

/** Abre la caja en este mismo equipo. La primera vez lo conecta, sin escribir códigos. */
import { useState } from "react";
import { browserStore, useRegister } from "@/lib/register/browser";
import { pendingOf } from "@/lib/register/store";
import { useCaja } from "./shell";
import { call, Check, Dialog, Field, Form, plural } from "./ui";

const guess = () => (/iPad|Tablet/i.test(navigator.userAgent) ? "Tablet" : /Mobi|Android/i.test(navigator.userAgent) ? "Celular" : "Computador");

export default function SellHere() {
  const { data } = useCaja();
  const state = useRegister();
  const [open, setOpen] = useState(false);
  const { register } = state;
  if (!state.ready) return null;
  // Una navegación completa: la caja trae sus propios estilos y se guarda para abrir sin internet.
  const go = () => window.location.assign("/vender");
  if (register?.business.id === data.business.id) return <button type="button" className="boton main vender-aqui" onClick={go}>Vender</button>;
  if (data.role !== "owner") return null;
  const waiting = pendingOf(state).length;
  return (
    <>
      <button type="button" className="boton main vender-aqui" onClick={() => setOpen(true)}>Vender</button>
      {open ? (
        <Dialog title="Vender en este equipo" onClose={() => setOpen(false)}>
          {register && waiting ? (
            <p className="note">Este equipo tiene {plural(waiting, "venta", "ventas")} sin subir de {register.business.name}. Abre esa caja con internet antes de cambiarlo.</p>
          ) : (
            <Form
              submit="Abrir la caja"
              onSubmit={async (f) => {
                const { code } = await call<{ code: string }>("device/code", { name: f.name, pointId: f.pointId });
                await browserStore().pair(code, f.demo === "on");
                go();
              }}
            >
              <p className="muted">Sirve en celular, tablet o computador. Cada persona entra con su PIN.</p>
              <Field label="Nombre de este equipo" name="name" required maxLength={40} defaultValue={guess()} />
              <label className="campo">Dónde va a vender<select name="pointId">{data.points.map((p) => <option key={p.id} value={p.id}>{p.name}{p.event ? `, ${p.event}` : ""}</option>)}</select></label>
              <Check name="demo" label="Solo para practicar" hint="Las ventas no cuentan ni descuentan stock." />
            </Form>
          )}
        </Dialog>
      ) : null}
    </>
  );
}
