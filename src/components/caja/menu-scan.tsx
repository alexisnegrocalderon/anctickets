"use client";

import { useId, useRef, useState } from "react";
import type { ScannedItem } from "@/lib/pos/types";
import { useCaja } from "./shell";
import { call, messageOf, money, plural } from "./ui";

/** Lo que se está revisando. [text] es el precio como lo escribe la persona. */
type Row = ScannedItem & { on: boolean; text: string };

const LONG_SIDE = 2000;
const typed = (text: string) => { const clean = text.replace(/[$.\s]/g, ""); return /^\d+$/.test(clean) ? Number(clean) : null; };
const same = (row: Row) => row.id !== null && typed(row.text) === row.was;
const counts = (row: Row) => row.on && typed(row.text) !== null && !same(row);

/** La achica en el teléfono: se lee igual, viaja rápido y sale siempre como JPEG. */
async function lighten(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, LONG_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
  } catch {
    throw new Error("No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Line({ row, set }: { row: Row; set: (next: Partial<Row>) => void }) {
  const missing = row.on && typed(row.text) === null;
  return (
    <li className={row.on ? "" : "fuera"}>
      <input type="checkbox" checked={row.on} onChange={(e) => set({ on: e.target.checked })} aria-label={`Agregar ${row.name}`} />
      <div className="grow">
        {row.id ? <b>{row.name}</b> : <input className="nombre" value={row.name} maxLength={60} aria-label="Nombre" onChange={(e) => set({ name: e.target.value })} />}
        <small className={missing ? "tag" : "muted"}>
          {missing ? "Falta el precio" : row.id === null ? "Nuevo" : same(row) ? "Ya está igual" : `Antes ${money(row.was ?? 0)}`}, {row.category}
        </small>
      </div>
      <input className="precio" inputMode="numeric" placeholder="$" value={row.text} aria-label={`Precio de ${row.name}`} aria-invalid={missing}
        onChange={(e) => set({ text: e.target.value })} onBlur={() => { const n = typed(row.text); if (n !== null) set({ text: money(n) }); }} />
    </li>
  );
}

/** Una foto de la lista de precios se convierte en productos. La IA propone; aquí se revisa y se guarda. */
export function MenuScan({ close }: { close: () => void }) {
  const { change, toast } = useCaja();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState<"read" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const help = useId();
  const total = rows.filter(counts).length;

  const read = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy("read");
    setError(null);
    try {
      const { items } = await call<{ items: ScannedItem[] }>("menu/read", { image: await lighten(file) });
      const key = (x: ScannedItem) => x.id ?? `${x.name}|${x.category}`.toLowerCase();
      const have = new Set(rows.map(key));
      const fresh = items.filter((x) => !have.has(key(x))).map((x) => ({ ...x, on: true, text: x.price === null ? "" : money(x.price) }));
      setRows([...rows, ...fresh]);
      if (!fresh.length) setError("Esa foto no trae productos nuevos.");
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(null);
  };

  const save = async () => {
    setBusy("save");
    setError(null);
    try {
      await change("menu/save", { items: rows.filter(counts).map((r) => ({ id: r.id, name: r.name, category: r.category, price: typed(r.text) })) });
      toast(`Listo: ${plural(total, "producto guardado", "productos guardados")}`);
      close();
    } catch (e) {
      setError(messageOf(e));
      setBusy(null);
    }
  };

  const pick = (input: HTMLInputElement) => { const file = input.files?.[0]; input.value = ""; read(file); };
  return (
    <div className="escaner">
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target)} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => pick(e.target)} />
      {rows.length ? (
        <>
          <p className="muted small">Revisa antes de guardar. Desmarca lo que no quieras.</p>
          <ul className="lista">{rows.map((row, i) => <Line key={row.id ?? i} row={row} set={(next) => setRows(rows.map((r, j) => (j === i ? { ...r, ...next } : r)))} />)}</ul>
        </>
      ) : (
        <p className="muted" id={help}>Sácale una foto a tu lista de precios. Sirve escrita a mano, impresa o en una pizarra. Después revisas todo antes de guardar.</p>
      )}
      {error ? <p className="falla" role="alert">{error}</p> : null}
      {busy === "read" ? <p className="leyendo" role="status">Leyendo tu lista. Puede tardar unos segundos.</p> : null}
      <div className="acciones">
        <button type="button" className={`boton ${rows.length ? "" : "main"}`} disabled={busy !== null} aria-describedby={rows.length ? undefined : help} onClick={() => camera.current?.click()}>
          {rows.length ? "Otra foto" : "Sacar foto"}
        </button>
        {rows.length ? (
          <button type="button" className="boton main" disabled={busy !== null || !total} onClick={save}>{total ? `Guardar ${total}` : "Nada que guardar"}</button>
        ) : (
          <button type="button" className="boton" disabled={busy !== null} onClick={() => gallery.current?.click()}>Elegir imagen</button>
        )}
      </div>
    </div>
  );
}
