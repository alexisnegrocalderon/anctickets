"use client";

import { useState } from "react";
import { useCaja } from "./shell";
import { brandInk, Check, Field, Form, Ring, useMedia } from "./ui";

/** Cómo se ve el negocio en la máquina. El panel mantiene los colores de TIDO. */
export default function Business() {
  const { data, change, toast } = useCaja();
  const [draft, setDraft] = useState(data.business);
  const night = useMedia("(prefers-color-scheme: dark)");
  return (
    <>
      <div className="head"><h1>Ajustes</h1></div>
      <div className="stack" style={{ maxWidth: 460 }}>
        <div className="grid place-items-center">
          <Ring size={190} filled={0.75} ink={brandInk(draft.accent, night)}><b style={{ fontSize: "2.2rem" }}>{draft.initials.toUpperCase()}</b></Ring>
          <p className="muted small mt-3.5">Así se ve tu marca en la máquina.</p>
        </div>
        <Form submit="Guardar" onSubmit={async (f) => { await change("business", { ...f, checkVouchers: f.checkVouchers === "on" }); toast("Guardado"); }}>
          <Field label="Nombre" name="name" required maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} hint="Sale en la pantalla y en el voucher." />
          <Field label="Iniciales" name="initials" required maxLength={3} value={draft.initials} onChange={(e) => setDraft({ ...draft, initials: e.target.value })} hint="Hasta 3 letras, al centro del anillo." />
          <Field label="Color" name="accent" type="color" value={draft.accent} onChange={(e) => setDraft({ ...draft, accent: e.target.value })} />
          <Check name="checkVouchers" defaultChecked={data.business.checkVouchers} label="Revisar vouchers con la máquina" hint="Agrega un botón en la caja que lee el QR y avisa si el pedido ya se entregó. Déjalo apagado si en la barra solo leen el papel." />
        </Form>
      </div>
    </>
  );
}
