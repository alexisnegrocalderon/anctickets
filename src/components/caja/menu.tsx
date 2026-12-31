"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Category, Product } from "@/lib/pos/types";
import { MenuScan } from "./menu-scan";
import { PromoEditor, Promos } from "./promos";
import { useCaja } from "./shell";
import { Dialog, Field, Form, messageOf, money, Remove, Segmented, useMedia } from "./ui";

function Mover({ kind, items, id }: { kind: "products" | "categories"; items: { id: string }[]; id: string }) {
  const { change } = useCaja();
  const [failed, setFailed] = useState<string | null>(null);
  const from = items.findIndex((x) => x.id === id);
  const go = (step: number) => {
    const ids = items.map((x) => x.id);
    ids.splice(from + step, 0, ids.splice(from, 1)[0]);
    change("order", { kind, ids }).then(() => setFailed(null), (e) => setFailed(messageOf(e)));
  };
  if (items.length < 2) return null;
  return (
    <div className="campo">Orden en la máquina
      <div className="acciones">
        <button type="button" className="boton" disabled={from === 0} onClick={() => go(-1)}>Mover antes</button>
        <button type="button" className="boton" disabled={from === items.length - 1} onClick={() => go(1)}>Mover después</button>
      </div>
      {failed ? <p className="falla" role="alert">{failed}</p> : null}
    </div>
  );
}

/** Para lo que se acaba de golpe, sin tener que contar. */
function Quick({ product }: { product: Product }) {
  const { change, toast } = useCaja();
  const [failed, setFailed] = useState<string | null>(null);
  const out = product.stock !== null && product.stock <= 0;
  const go = () =>
    change("product", { ...product, stock: out ? null : 0, stockWas: null }).then(
      () => { setFailed(null); toast(out ? `${product.name} se vende de nuevo, sin límite` : `${product.name} quedó agotado`); },
      (e) => setFailed(messageOf(e)),
    );
  return (
    <div><button type="button" className="boton w-full" onClick={go}>{out ? "Volver a vender sin límite" : "Marcar agotado"}</button>
      {failed ? <p className="falla" role="alert">{failed}</p> : null}</div>
  );
}

function ProductEditor({ product, category, siblings, close }: { product?: Product; category: Category; siblings: Product[]; close: () => void }) {
  const { data, change, toast } = useCaja();
  return (
    <Form
      submit={product ? "Guardar" : "Agregar producto"}
      extra={product ? <Remove label="Quitar" confirm="Confirmar" onConfirm={async () => { await change("product/remove", { id: product.id }); close(); toast(`${product.name} salió de la carta`); }} /> : null}
      onSubmit={async (f) => {
        const price = Number(f.price.replace(/[$.\s]/g, ""));
        const typed = f.stock.trim();
        const stock = typed === "" ? null : /^-?\d+$/.test(typed) ? Number(typed) : typed; // lo que no es un número lo rechaza el servidor
        await change("product", { stock, stockWas: product?.stock ?? null, id: product?.id, name: f.name, price: f.price.trim() ? price : null, categoryId: f.categoryId });
        toast(product ? "Guardado" : `${f.name.trim()} ya está en la carta`);
        close();
      }}
    >
      <Field label="Nombre" name="name" required maxLength={60} defaultValue={product?.name ?? ""} autoFocus={!product} />
      <Field label="Precio" name="price" required inputMode="numeric" placeholder="$5.000" defaultValue={product ? money(product.price) : ""} hint="En pesos, con IVA incluido." />
      <Field
        key={product?.stock ?? "sin"} label="Stock (opcional)" name="stock" inputMode="numeric" placeholder="Sin control" defaultValue={product?.stock ?? ""}
        hint={product?.stock != null && product.stock < 0 ? `Se vendieron ${-product.stock} de más. Escribe cuántos hay ahora.` : "Cuántos quedan. Vacío: se vende sin límite."}
      />
      {product ? <Quick product={product} /> : null}
      <label className="campo">Categoría<select name="categoryId" defaultValue={category.id}>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {product ? <Mover kind="products" items={siblings} id={product.id} /> : null}
    </Form>
  );
}

function CategoryEditor({ category, pick, close }: { category?: Category; pick: (id: string) => void; close: () => void }) {
  const { data, change, toast } = useCaja();
  return (
    <Form
      submit={category ? "Guardar" : "Crear categoría"}
      extra={category ? <Remove label="Quitar" confirm="Confirmar" onConfirm={async () => { await change("category/remove", { id: category.id }); close(); }} /> : null}
      onSubmit={async (f) => {
        const next = await change("category", { id: category?.id, name: f.name });
        if (!category) pick(next.categories.at(-1)!.id);
        toast(category ? "Guardado" : "Categoría creada");
        close();
      }}
    >
      <Field label="Nombre" name="name" required maxLength={20} defaultValue={category?.name ?? ""} autoFocus hint="Corto: es una pestaña en la máquina." />
      {category ? <Mover kind="categories" items={data.categories} id={category.id} /> : null}
    </Form>
  );
}

/** Lo que se está editando. Sin id, es algo nuevo. */
type Editing = { what: "product" | "category" | "promo" | "scan"; id: string | null } | null;

/** Los productos se editan sobre la misma grilla que ve quien vende. */
export default function Menu() {
  const { data, refresh } = useCaja();
  const wide = useMedia("(min-width: 1024px)");
  const [picked, setPicked] = useState(data.categories[0]?.id);
  const [editing, setEditing] = useState<Editing>(null);
  const category = data.categories.find((c) => c.id === picked) ?? data.categories[0];
  const products = data.products.filter((p) => p.categoryId === category?.id);
  const close = () => setEditing(null);
  const pick = (id: string) => { setPicked(id); close(); };
  useEffect(() => { refresh().catch(() => {}); }, [refresh]); // el stock cambió mientras se miraba otra página

  let editor: ReactNode = null;
  let title = "";
  if (editing?.what === "product" && category) {
    const product = data.products.find((p) => p.id === editing.id);
    title = product ? "Editar producto" : `Nuevo en ${category.name}`;
    editor = <ProductEditor key={editing.id ?? "nuevo"} product={product} category={category} siblings={products} close={close} />;
  } else if (editing?.what === "category") {
    const current = data.categories.find((c) => c.id === editing.id);
    title = current ? "Editar categoría" : "Nueva categoría";
    editor = <CategoryEditor key={editing.id ?? "nueva"} category={current} pick={setPicked} close={close} />;
  } else if (editing?.what === "promo") {
    const promo = data.promos.find((p) => p.id === editing.id);
    title = promo ? "Editar promoción" : "Nueva promoción";
    editor = <PromoEditor key={editing.id ?? "nueva-promo"} promo={promo} close={close} />;
  }
  if (editing?.what === "scan") {
    title = "Escanear lista";
    editor = <MenuScan close={close} />;
  }
  const scan = data.scanMenu ? <button type="button" className="boton" onClick={() => setEditing({ what: "scan", id: null })}>Escanear lista</button> : null;
  const promos = <Promos onEdit={(id) => setEditing({ what: "promo", id })} />;

  return (
    <>
      <div className="head">
        <div><h1>Carta</h1><p className="muted small mt-1">Así se ve en la máquina. Toca un producto para cambiarlo.</p></div>
        <div className="line">{scan}<button type="button" className="boton" onClick={() => setEditing({ what: "category", id: null })}>Nueva categoría</button></div>
      </div>
      <div className="carta">
        <div className="maquina">
          <header><b>{data.business.name}</b>{category ? <button type="button" className="enlace" onClick={() => setEditing({ what: "category", id: category.id })}>Editar {category.name}</button> : null}</header>
          {category ? (
            <>
              <Segmented label="Categorías" value={category.id} onChange={pick} options={data.categories.map((c) => [c.id, c.name])} />
              <div className="tiles">
                {products.map((p) => (
                  <button type="button" className="tile" key={p.id} aria-pressed={editing?.what === "product" && editing.id === p.id} onClick={() => setEditing({ what: "product", id: p.id })}>
                    {p.stock !== null && p.stock <= 10 ? <span className="tag">{p.stock > 0 ? `Quedan ${p.stock}` : "Agotado"}</span> : null}<b>{p.name}</b><span className="muted">{money(p.price)}</span>
                  </button>
                ))}
                <button type="button" className="tile nuevo" onClick={() => setEditing({ what: "product", id: null })}>Agregar producto</button>
              </div>
            </>
          ) : (
            <div className="vacio"><p>La carta está vacía. {scan ? "Sácale una foto a tu lista de precios, o parte por una categoría." : "Parte por una categoría, por ejemplo Tragos."}</p>{scan}
              <button type="button" className="boton" onClick={() => setEditing({ what: "category", id: null })}>Crear la primera categoría</button></div>
          )}
        </div>
        {wide ? (
          <div className="editor">
            {editor ? (
              <><div className="line between"><h2>{title}</h2><button type="button" className="cerrar" aria-label="Cerrar" onClick={close}>✕</button></div>{editor}</>
            ) : (
              <>{promos}<p className="muted small">Los cambios llegan en cerca de un minuto a las máquinas en uso. Un pedido abierto mantiene su precio. El stock se revisa de nuevo justo antes de cobrar.</p></>
            )}
          </div>
        ) : (
          <>{promos}{editor ? <Dialog title={title} onClose={close}>{editor}</Dialog> : null}</>
        )}
      </div>
    </>
  );
}
