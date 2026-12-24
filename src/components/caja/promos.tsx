"use client";

import { useState } from "react";
import type { Product, Promo, PromoKind } from "@/lib/pos/types";
import { useCaja } from "./shell";
import { Check, Field, Form, money, Remove, Segmented } from "./ui";

const DAYS: [number, string, string][] = [[1, "Lun", "lunes"], [2, "Mar", "martes"], [3, "Mié", "miércoles"], [4, "Jue", "jueves"], [5, "Vie", "viernes"], [6, "Sáb", "sábado"], [7, "Dom", "domingo"]];
const KINDS: [PromoKind, string][] = [["two_for_one", "2x1"], ["percent", "Descuento"], ["price", "Precio fijo"]];
const whole = (text: string) => (/^\d+$/.test(text) ? Number(text) : null);

/** El mismo redondeo que hace la máquina: a la decena más cercana. */
export const discounted = (price: number, percent: number) => Math.floor((price * (100 - percent) + 500) / 1000) * 10;

function when({ days, from, to }: Promo) {
  const names = DAYS.filter(([d]) => days.includes(d)).map(([, , name]) => name);
  const list = days.length === 7 ? "Todos los días" : names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
  return `${list[0].toUpperCase()}${list.slice(1)}, de ${from} a ${to}${to < from ? " del día siguiente" : ""}`;
}
const what = (p: Promo) => (p.kind === "two_for_one" ? "2x1" : p.kind === "percent" ? `${p.value}% menos` : `a ${money(p.value)}`);

export function Promos({ onEdit }: { onEdit: (id: string | null) => void }) {
  const { data } = useCaja();
  return (
    <section>
      <h2>Happy hour y promociones</h2>
      {data.promos.length > 0 ? (
        <ul className="lista my-3.5">{data.promos.map((p) => {
          const count = p.products.filter((id) => data.products.some((x) => x.id === id)).length;
          return (
            <li key={p.id}><button type="button" className="venta" onClick={() => onEdit(p.id)}><span className="grow"><b>{p.name}</b>, {what(p)} {!p.active ? <span className="tag">En pausa</span> : null}<br />
              <span className="muted small">{when(p)}. {count === 1 ? "1 producto" : `${count} productos`}.</span></span></button></li>
          );
        })}</ul>
      ) : null}
      <p className="muted small mb-3.5 mt-2">Los precios cambian solos en las máquinas a la hora que elijas, aunque no haya internet.</p>
      <button type="button" className="boton" disabled={!data.products.length} onClick={() => onEdit(null)}>Nueva promoción</button>
    </section>
  );
}

export function PromoEditor({ promo, close }: { promo?: Promo; close: () => void }) {
  const { data, change, toast } = useCaja();
  const [kind, setKind] = useState<PromoKind>(promo?.kind ?? "two_for_one");
  const [value, setValue] = useState(promo && promo.kind !== "two_for_one" ? String(promo.value) : "");
  const [days, setDays] = useState(promo?.days ?? [4, 5, 6]);
  const [chosen, setChosen] = useState(() => new Set(promo?.products.filter((id) => data.products.some((p) => p.id === id)) ?? []));
  const flip = (ids: string[], on: boolean) => setChosen((old) => { const next = new Set(old); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); return next; });
  const amount = whole(value.replace(/[$.\s%]/g, ""));
  const priceNow = (p: Product) => {
    if (kind === "two_for_one" || amount == null) return null;
    const price = kind === "percent" ? (amount >= 1 && amount <= 99 ? discounted(p.price, amount) : p.price) : amount;
    return price < p.price ? price : null;
  };
  return (
    <Form
      submit={promo ? "Guardar" : "Crear promoción"}
      extra={promo ? <Remove label="Quitar" confirm="Confirmar" onConfirm={async () => { await change("promo/remove", { id: promo.id }); close(); toast(`${promo.name} se quitó`); }} /> : null}
      onSubmit={async (f) => {
        await change("promo", { id: promo?.id, name: f.name, kind, value: amount, days, from: f.from, to: f.to, products: [...chosen], active: f.paused !== "on" });
        toast(promo ? "Guardado" : `${f.name.trim()} quedó lista`);
        close();
      }}
    >
      <Field label="Nombre" name="name" required maxLength={24} defaultValue={promo?.name ?? "Happy hour"} hint="Se ve en la máquina mientras dura." />
      <div className="campo">Tipo
        <Segmented label="Tipo" value={kind} onChange={(k) => { setKind(k); setValue(""); }} options={KINDS} />
        {kind === "two_for_one" ? <small>Paga uno y lleva dos del mismo producto. Si lleva tres, paga dos.</small> : null}
      </div>
      {kind !== "two_for_one" ? (
        <Field
          key={kind} label={kind === "percent" ? "Porcentaje de descuento" : "Precio de cada uno"} name="value" required inputMode="numeric" placeholder={kind === "percent" ? "30" : "$3.000"}
          value={value} onChange={(e) => setValue(e.target.value)} hint={kind === "percent" ? "El precio se redondea a la decena." : "Vale para todos los productos que elijas abajo."}
        />
      ) : null}
      <fieldset className="campo">
        <legend>Días en que empieza</legend>
        <div className="days">{DAYS.map(([d, short, name]) => (
          <button type="button" key={d} aria-pressed={days.includes(d)} aria-label={name} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())}>{short}</button>
        ))}</div>
      </fieldset>
      <div className="acciones"><Field label="Desde" name="from" type="time" required defaultValue={promo?.from ?? "20:00"} /><Field label="Hasta" name="to" type="time" required defaultValue={promo?.to ?? "22:00"} /></div>
      <p className="muted small -mt-2.5">Si termina después de medianoche, sigue contando como el día en que empezó.</p>
      <fieldset className="campo">
        <legend>Productos</legend>
        {data.categories.map((c) => {
          const own = data.products.filter((p) => p.categoryId === c.id);
          const every = own.length > 0 && own.every((p) => chosen.has(p.id));
          return own.length > 0 ? (
            <div className="conjunto" key={c.id}>
              <div className="line between"><b>{c.name}</b><button type="button" className="enlace" onClick={() => flip(own.map((p) => p.id), !every)}>{every ? "Ninguno" : "Todos"}</button></div>
              {own.map((p) => {
                const now = chosen.has(p.id) ? priceNow(p) : null;
                return (
                  <label className="check" key={p.id}><input type="checkbox" checked={chosen.has(p.id)} onChange={(e) => flip([p.id], e.target.checked)} />
                    <span className="grow">{p.name}</span><span className="money">{now != null ? <><s className="muted small">{money(p.price)}</s> {money(now)}</> : money(p.price)}</span></label>
                );
              })}
            </div>
          ) : null;
        })}
      </fieldset>
      {promo ? <Check name="paused" defaultChecked={!promo.active} label="En pausa" hint="Queda guardada, pero no se aplica." /> : null}
    </Form>
  );
}
