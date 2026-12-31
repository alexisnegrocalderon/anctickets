"use client";

import { useState } from "react";
import { useCaja } from "./shell";
import { brandInk, Check, Field, Form, plural, Remove, Ring, Segmented, useMedia } from "./ui";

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
        <Receipts />
      </div>
    </>
  );
}

/** Boletas electrónicas con la cuenta de OpenFactura del negocio. */
function Receipts() {
  const { data, change, toast } = useCaja();
  const now = data.receipts;
  const on = now !== null && now.mode !== "none";
  const [mode, setMode] = useState<"cash" | "all">(now?.mode === "all" ? "all" : "cash");
  const [replacing, setReplacing] = useState(false);
  return (
    <section>
      <h2>Boletas</h2>
      <p className="muted small mb-3">
        {on
          ? `Se emiten a nombre de ${now.company}, RUT ${now.rut}. La máquina pregunta «¿Desea imprimir su boleta?». Si dicen que no, la muestra en un QR.`
          : "Conecta tu cuenta de OpenFactura y la caja emite las boletas sola, desde ese momento. No emite por ventas anteriores."}
      </p>
      {on && now.missing > 0 ? (
        <div className="mb-4">
          <p className="falla" role="alert">{plural(now.missing, "venta espera", "ventas esperan")} su boleta. {now.problem ?? "Se emiten solas en unos minutos."}</p>
          <button type="button" className="boton mt-2" onClick={() => change("receipts/issue", {}).then((d) => toast(d.receipts?.missing ? "Todavía faltan algunas" : "Boletas al día"), (e: Error) => toast(e.message))}>Emitir ahora</button>
        </div>
      ) : null}
      <Form
        submit={on ? "Guardar boletas" : "Conectar"}
        extra={on ? <Remove label="Desconectar" confirm="¿Dejar de emitir?" onConfirm={() => change("receipts", { mode: "none" })} /> : undefined}
        onSubmit={async (f) => { await change("receipts", { mode, key: f.key }); setReplacing(false); toast("Boletas listas"); }}
      >
        <Segmented label="Qué ventas llevan boleta" options={[["cash", "Solo efectivo"], ["all", "Efectivo y tarjeta"]]} value={mode} onChange={setMode} />
        <p className="muted small my-3">
          {mode === "cash"
            ? "Para quien declaró en el SII que el comprobante de la tarjeta vale como boleta."
            : "Solo si declaraste en el SII que siempre emites boleta, también con tarjeta. Si no, la misma venta se declara dos veces."}
        </p>
        {on && !replacing
          ? <button type="button" className="boton" onClick={() => setReplacing(true)}>Cambiar la llave</button>
          : <Field label="Llave de OpenFactura" name="key" type="password" required maxLength={200} hint="La API key de tu cuenta. Se guarda cifrada y nadie la vuelve a ver." />}
      </Form>
    </section>
  );
}
