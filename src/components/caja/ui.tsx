"use client";

/** Piezas del panel de la caja. */
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";

export const money = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(n).toString().replace(/\B(?=(\d{3})+$)/g, ".");
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "No se pudo. Prueba de nuevo.");

export async function call<T>(path: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/caja/${path}`, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "offline", "Sin conexión. Revisa el internet y prueba de nuevo.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401) window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  if (!res.ok || !data) throw new ApiError(res.status, data?.error, data?.message ?? "El servidor no respondió. Prueba de nuevo.");
  return data as T;
}

// Marca del negocio en la máquina: el color se ajusta para que siempre se lea.
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (hex: string, target: string, t: number) =>
  "#" + rgb(hex).map((c, i) => Math.round(c + (rgb(target)[i] - c) * t).toString(16).padStart(2, "0")).join("");
/** El color del negocio como tinta: se aclara de noche y se oscurece de día hasta que se lee. */
export function brandInk(accent: string, night: boolean) {
  let ink = night && luminance(accent) < 0.25 ? mix(accent, "#ffffff", 0.4) : accent;
  for (let i = 0; i < 20 && (night ? luminance(ink) < 0.24 : luminance(ink) > 0.14); i++) ink = mix(ink, night ? "#ffffff" : "#000000", 0.1);
  return ink;
}

export function Ring({ size, filled, children, ink }: { size: number; filled: number; children: ReactNode; ink?: string }) {
  const width = Math.max(4, size * 0.045);
  const radius = size / 2 - size * 0.1;
  const length = 2 * Math.PI * radius;
  return (
    <div className="aro" style={{ width: size, height: size }}>
      <div className="groove" />
      <div className="plate" />
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2} cy={size / 2} r={radius} strokeWidth={width} strokeDasharray={length} strokeDashoffset={length * (1 - filled)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ opacity: filled > 0 ? 1 : 0, ...(ink ? { stroke: ink } : {}) }}
        />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Segmented<T extends string | boolean>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button type="button" key={String(id)} aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>
      ))}
    </div>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="campo">
      {label}
      <input autoComplete="off" {...input} />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Check({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="check">
      <input type="checkbox" {...input} />
      <span>{label}{hint ? <small>{hint}</small> : null}</span>
    </label>
  );
}

/** [onSubmit] recibe los campos. Si falla, el motivo se muestra aquí y lo escrito no se pierde. */
export function Form({ onSubmit, submit, children, extra }: { onSubmit: (fields: Record<string, string>) => Promise<unknown>; submit: string; children: ReactNode; extra?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const fields: Record<string, string> = {};
        new FormData(event.currentTarget).forEach((value, key) => { if (typeof value === "string") fields[key] = value; });
        setBusy(true);
        setError(null);
        try { await onSubmit(fields); } catch (e) { setError(messageOf(e)); }
        setBusy(false);
      }}
    >
      {children}
      {error ? <p className="falla" role="alert">{error}</p> : null}
      <div className="acciones">{extra}<button type="submit" className="boton main" disabled={busy}>{submit}</button></div>
    </form>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={() => ref.current?.close()}>✕</button>
      </header>
      {children}
    </dialog>
  );
}

/** Botón que pide confirmar en el mismo lugar antes de quitar algo. */
export function Remove({ label, confirm, onConfirm, plain }: { label: string; confirm: string; onConfirm: () => Promise<unknown>; plain?: boolean }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (error) return <p className="falla" role="alert">{error}</p>;
  return (
    <button
      type="button"
      className={`boton ${plain && !asking ? "" : "danger"}`}
      onBlur={() => setAsking(false)}
      onClick={() => (asking ? onConfirm().then(() => setAsking(false), (e) => setError(messageOf(e))) : setAsking(true))}
    >
      {asking ? confirm : label}
    </button>
  );
}

/** Sigue una condición de la pantalla. En el servidor parte en [initial]. */
export function useMedia(query: string, initial = false) {
  const [matches, setMatches] = useState(initial);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}
