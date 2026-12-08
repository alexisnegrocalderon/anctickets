"use client";

import { useActionState } from "react";
import { definirClave, type ClaveEstado } from "./actions";

const field =
  "w-full min-w-0 rounded-xl bg-[var(--anc-fill)] px-4 py-3 text-base text-[var(--anc-text)] placeholder:text-[var(--anc-muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--anc-btn)]";

export default function ClaveForm() {
  const [estado, action, cargando] = useActionState<ClaveEstado, FormData>(definirClave, null);
  return (
    <form action={action} className="flex max-w-sm flex-col gap-3">
      <input name="password" type="password" autoComplete="new-password" required minLength={12} placeholder="Clave nueva (12 o más caracteres)" className={field} />
      <input name="repeat" type="password" autoComplete="new-password" required minLength={12} placeholder="Repite la clave" className={field} />
      <button type="submit" disabled={cargando} className="neon w-full disabled:opacity-60 sm:w-auto">
        {cargando ? "Guardando…" : "Guardar clave"}
      </button>
      {estado ? (
        <p role="status" className={`text-sm font-semibold ${estado.ok ? "text-[var(--anc-ok)]" : "text-[var(--anc-bad)]"}`}>
          {estado.mensaje}
        </p>
      ) : null}
    </form>
  );
}
