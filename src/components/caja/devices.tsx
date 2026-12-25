"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Point } from "@/lib/pos/types";
import { useCaja } from "./shell";
import { call, Dialog, Field, Form, plural, Remove, Ring } from "./ui";

function ago(iso: string) {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 2) return "recién";
  if (minutes < 60) return `hace ${minutes} minutos`;
  if (minutes < 60 * 36) return `hace ${plural(Math.round(minutes / 60), "hora", "horas")}`;
  return `hace ${plural(Math.round(minutes / 1440), "día", "días")}`;
}

type Ticket = { code: string; deviceId: string; seconds: number };

/** El código a la vista, esperando a que la máquina lo use. */
function Waiting({ ticket, again, onClose }: { ticket: Ticket; again: () => void; onClose: () => void }) {
  const { refresh, toast } = useCaja();
  const [left, setLeft] = useState(ticket.seconds * 1000);
  const [qr, setQr] = useState<string | null>(null);
  // El código va después de #: el navegador nunca lo manda a un servidor.
  useEffect(() => { QRCode.toDataURL(`${location.origin}/vender#${ticket.code}`, { margin: 2, width: 360 }).then(setQr, () => undefined); }, [ticket]);
  useEffect(() => {
    const end = Date.now() + ticket.seconds * 1000;
    let current = true;
    let turns = 0;
    const timer = setInterval(async () => {
      setLeft(Math.max(0, end - Date.now()));
      if (++turns % 3 || document.hidden || Date.now() > end) return;
      const next = await refresh().catch(() => null);
      const device = next?.devices.find((d) => d.id === ticket.deviceId);
      if (current && device) { current = false; toast(`${device.name} quedó conectada`); onClose(); }
    }, 1000);
    return () => { current = false; clearInterval(timer); };
  }, [ticket, refresh, toast, onClose]);
  return (
    <div className="codigo">
      <Ring size={210} filled={left / (ticket.seconds * 1000)}><strong>{ticket.code.slice(0, 4)}<br />{ticket.code.slice(4)}</strong></Ring>
      {left > 0 ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} width={170} height={170} alt="Código QR para abrir la caja en otro equipo" className="rounded-2xl" /> : null}
          <p><b>Celular, tablet o computador:</b> escanea el QR, o abre {location.host}/vender y escribe el código.<br /><b>Máquina:</b> abre TIDO y escribe el código.</p>
          <p className="muted small">Sirve una vez y vence en {plural(Math.ceil(left / 60_000), "minuto", "minutos")}.</p>
        </>
      )
        : <><p className="falla">El código venció.</p><button type="button" className="boton" onClick={again}>Crear otro</button></>}
    </div>
  );
}

function Pairing({ onClose }: { onClose: () => void }) {
  const { data } = useCaja();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  return (
    <Dialog title={ticket ? "Conecta el otro equipo" : "Conectar otro equipo"} onClose={onClose}>
      {ticket ? <Waiting ticket={ticket} again={() => setTicket(null)} onClose={onClose} /> : (
        <Form submit="Crear código" onSubmit={async (f) => setTicket(await call<Ticket>("device/code", f))}>
          <Field label="Nombre del equipo" name="name" required maxLength={40} defaultValue={`Caja ${data.devices.length + 1}`} hint="Para reconocerla aquí. Puedes pegarle una etiqueta igual." />
          <label className="campo">Dónde va a vender<select name="pointId">{data.points.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </Form>
      )}
    </Dialog>
  );
}

function PointEditor({ point, onClose }: { point?: Point; onClose: () => void }) {
  const { data, change, toast } = useCaja();
  return (
    <Dialog title={point ? "Editar punto" : "Nuevo punto"} onClose={onClose}>
      <Form submit={point ? "Guardar" : "Crear punto"} onSubmit={async (f) => { await change("point", { id: point?.id, ...f }); onClose(); toast(point ? "Guardado" : "Punto creado"); }}>
        <Field label="Nombre" name="name" required maxLength={40} defaultValue={point?.name ?? ""} hint="Sale impreso en el voucher. Por ejemplo, Barra 1." />
        <label className="campo">Evento
          <select name="eventId" defaultValue={point?.eventId ?? ""}>
            <option value="">Sin evento</option>
            {data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <small>Sus ventas se suman a las entradas de ese evento. Cámbialo antes de cada fecha.</small>
        </label>
      </Form>
    </Dialog>
  );
}

type Open = { what: "pair" } | { what: "point" | "device"; id: string | null } | null;

export default function Devices() {
  const { data, change, toast } = useCaja();
  const [open, setOpen] = useState<Open>(null);
  const [close] = useState(() => () => setOpen(null)); // siempre la misma: la espera del código no se reinicia
  const device = open?.what === "device" ? data.devices.find((d) => d.id === open.id) : undefined;
  return (
    <>
      <div className="head">
        <div><h1>Máquinas</h1><p className="muted small mt-1">Celulares, tablets, computadores y máquinas de pago que venden. Todos suman en la misma cuenta.</p></div>
        <div className="line"><button type="button" className="boton" onClick={() => setOpen({ what: "point", id: null })}>Nuevo punto</button><button type="button" className="boton main" onClick={() => setOpen({ what: "pair" })}>Conectar otro equipo</button></div>
      </div>
      <div className="stack narrow">{data.points.map((p) => {
        const here = data.devices.filter((d) => d.pointId === p.id);
        return (
          <section key={p.id}>
            <div className="line between"><div><h2>{p.name}</h2><p className="muted small">{p.event ?? "Sin evento"}</p></div><button type="button" className="enlace" onClick={() => setOpen({ what: "point", id: p.id })}>Editar {p.name}</button></div>
            <ul className="lista mt-3">
              {here.length ? here.map((d) => (
                <li key={d.id}><div className="grow"><b>{d.name}</b> {d.demo ? <span className="tag">Demo, no cuenta</span> : null}<br /><span className="muted small">Última conexión {ago(d.lastSeen)}, {d.version === "web" ? "navegador" : `versión ${d.version || "sin dato"}`}</span></div>
                  <button type="button" className="enlace" onClick={() => setOpen({ what: "device", id: d.id })} aria-label={`Editar ${d.name}`}>Editar</button></li>
              )) : <li className="muted">Sin equipos</li>}
            </ul>
          </section>
        );
      })}</div>
      {open?.what === "pair" ? <Pairing onClose={close} /> : null}
      {open?.what === "point" ? <PointEditor point={data.points.find((p) => p.id === open.id)} onClose={close} /> : null}
      {device ? (
        <Dialog title={device.name} onClose={close}>
          <Form
            submit="Guardar" onSubmit={async (f) => { await change("device", { id: device.id, ...f }); close(); toast("Guardado"); }}
            extra={<Remove label="Desconectar" confirm="Confirmar" onConfirm={async () => { await change("device/remove", { id: device.id }); close(); toast(`${device.name} quedó desconectada`); }} />}
          >
            <Field label="Nombre" name="name" required maxLength={40} defaultValue={device.name} />
            <label className="campo">Dónde vende<select name="pointId" defaultValue={device.pointId}>{data.points.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <p className="muted small">Si la desconectas deja de subir ventas. Espera a que termine su turno: lo que no haya subido queda solo en ese equipo.</p>
          </Form>
        </Dialog>
      ) : null}
    </>
  );
}
