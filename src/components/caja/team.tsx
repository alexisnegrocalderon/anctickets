"use client";

import { useState } from "react";
import type { PosData, PosRole } from "@/lib/pos/types";
import { useCaja } from "./shell";
import { call, Check, Dialog, Field, Form, messageOf, Remove } from "./ui";

const ROLES: [PosRole, string, string][] = [
  ["viewer", "Ver las ventas", "Mira los totales en vivo. No cambia nada."],
  ["manager", "Manejar la carta", "Además cambia productos, precios y stock, y anula ventas."],
  ["owner", "Acceso completo", "Además maneja equipo, máquinas y ajustes."],
];
const roleName = (role: PosRole) => ROLES.find(([id]) => id === role)![1];

function RoleOptions({ role }: { role: PosRole }) {
  return (
    <fieldset className="campo"><legend>Qué podrá hacer</legend>
      <div className="grid gap-3">{ROLES.map(([id, name, hint]) => <label className="check" key={id}><input type="radio" name="role" value={id} defaultChecked={id === role} /><span>{name}<small>{hint}</small></span></label>)}</div>
    </fieldset>
  );
}

/** Quién más entra al panel. Cada persona usa su propia cuenta de Google. */
function People() {
  const { data, change, refresh, toast } = useCaja();
  const [open, setOpen] = useState<string | null>(null);
  const [link, setLink] = useState<{ url: string; email: string; sent: boolean } | null>(null);
  const person = data.people.find((p) => p.email === open);
  const close = () => { setOpen(null); setLink(null); };
  return (
    <section>
      <h2>Quién entra al panel</h2>
      <p className="muted small mb-3">Tú y quienes agregues aquí. Entran con su cuenta de Google, sin otra clave.</p>
      {data.people.length > 0 ? (
        <ul className="lista mb-4">{data.people.map((p) => (
          <li key={p.email}><span className="grow"><b>{p.email}</b><br /><span className="muted small">{roleName(p.role)}</span></span>
            <button type="button" className="enlace" onClick={() => setOpen(p.email)} aria-label={`Cambiar el acceso de ${p.email}`}>Cambiar</button></li>
        ))}</ul>
      ) : null}
      <button type="button" className="boton" onClick={() => setOpen("new")}>Dar acceso</button>
      {open === "new" ? (
        <Dialog title={link ? "Ya tiene acceso" : "Dar acceso al panel"} onClose={close}>
          {link ? (
            <div className="stack" style={{ gap: 18 }}>
              <p>{link.sent ? `Le avisamos a ${link.email}. ` : `No pudimos enviar el correo a ${link.email}. Mándale tú el enlace. `}Entra con Google usando ese mismo correo.</p>
              <button type="button" className="boton main" onClick={() => navigator.clipboard.writeText(link.url).then(() => toast("Enlace copiado"), () => toast(link.url))}>Copiar enlace</button>
            </div>
          ) : (
            <Form submit="Dar acceso" onSubmit={async (f) => {
              const r = await call<PosData & { link: string; sent: boolean }>("people/invite", { email: f.email, role: f.role });
              setLink({ url: r.link, email: f.email.trim().toLowerCase(), sent: r.sent });
              await refresh();
            }}>
              <Field label="Correo de Google" name="email" type="email" required maxLength={200} />
              <RoleOptions role="viewer" />
            </Form>
          )}
        </Dialog>
      ) : null}
      {person ? (
        <Dialog title="Cambiar acceso" onClose={close}>
          <Form
            submit="Guardar" onSubmit={async (f) => { await change("people/role", { email: person.email, role: f.role }); close(); toast("Guardado"); }}
            extra={person.you ? null : <Remove label="Quitar acceso" confirm="Confirmar" onConfirm={async () => { await change("people/remove", { email: person.email }).catch((e) => { throw new Error(messageOf(e)); }); close(); toast(`${person.email} ya no puede entrar`); }} />}
          >
            <p className="muted">{person.email}</p>
            <RoleOptions role={person.role} />
          </Form>
        </Dialog>
      ) : null}
    </section>
  );
}

export default function Team() {
  const { data, change, toast } = useCaja();
  const [editing, setEditing] = useState<string | null>(null);
  const person = data.cashiers.find((c) => c.id === editing);
  const close = () => setEditing(null);
  return (
    <>
      <div className="head"><h1>Equipo</h1></div>
      <div className="stack narrow" style={{ gap: 44 }}>
        <section>
          <h2>Quién vende en la máquina</h2>
          <p className="muted small mb-3">Entran con su PIN de 4 números.</p>
          {data.cashiers.length ? (
            <ul className="lista mb-4">{data.cashiers.map((c) => (
              <li key={c.id}><span className="grow"><b>{c.name}</b>{c.manager ? <><br /><span className="muted small">Puede anular ventas</span></> : null}</span>
                <button type="button" className="enlace" onClick={() => setEditing(c.id)} aria-label={`Editar a ${c.name} o cambiar su PIN`}>Editar o cambiar PIN</button></li>
            ))}</ul>
          ) : <div className="vacio mb-4"><p>Agrega al menos una persona. Sin PIN, nadie puede vender.</p></div>}
          <button type="button" className="boton" onClick={() => setEditing("new")}>Agregar persona</button>
        </section>
        <People />
      </div>
      {editing ? (
        <Dialog title={person ? person.name : "Agregar persona"} onClose={close}>
          <Form
            submit={person ? "Guardar" : "Agregar persona"}
            extra={person ? <Remove label="Quitar" confirm="Confirmar" onConfirm={async () => { await change("cashier/remove", { id: person.id }); close(); toast(`${person.name} ya no puede entrar`); }} /> : null}
            onSubmit={async (f) => { await change("cashier", { id: person?.id, name: f.name, pin: f.pin || undefined, manager: f.manager === "on" }); close(); toast(person ? "Guardado" : `${f.name.trim()} ya puede vender`); }}
          >
            <Field label="Nombre" name="name" required maxLength={30} defaultValue={person?.name ?? ""} />
            <Field
              label={person ? "PIN nuevo" : "PIN"} name="pin" required={!person} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} title="4 números"
              hint={person ? "Déjalo vacío para mantener el actual. No se puede ver, solo cambiar." : "4 números, distintos para cada persona. Anótalo: después no se puede ver."}
            />
            <Check name="manager" defaultChecked={person?.manager ?? false} label="Puede anular ventas" hint="La máquina pide su PIN para anular. Dáselo a quien esté a cargo." />
          </Form>
        </Dialog>
      ) : null}
    </>
  );
}
