"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { createPasskeyClient } from "@/lib/supabase/client";
import { completarIngreso, verificarClave, type PasoClave } from "./actions";

const field =
  "w-full min-w-0 rounded-xl bg-[var(--anc-fill)] px-4 py-3.5 text-base text-[var(--anc-text)] placeholder:text-[var(--anc-muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--anc-btn)]";

export default function IngresoForm() {
  const [clave, claveAction, claveCargando] = useActionState<PasoClave | null, FormData>(verificarClave, null);
  const router = useRouter();
  const [faceError, setFaceError] = useState<string | null>(null);
  const [faceCargando, setFaceCargando] = useState(false);
  const paso2 = clave?.ok === true;

  async function entrarConFaceId() {
    setFaceError(null);
    setFaceCargando(true);
    try {
      const { error } = await createPasskeyClient().auth.signInWithPasskey();
      if (error) {
        setFaceError("No se pudo usar el Face ID. Revisa que este dispositivo tenga una passkey registrada.");
        return;
      }
      const res = await completarIngreso();
      if (!res.ok) {
        setFaceError(res.error);
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setFaceError("Se canceló o falló el Face ID. Intenta de nuevo.");
    } finally {
      setFaceCargando(false);
    }
  }

  if (paso2) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-[var(--anc-muted-text)]">Clave correcta. Ahora confirma con Face ID.</p>
        <button
          type="button"
          onClick={entrarConFaceId}
          disabled={faceCargando}
          className="neon neon--lg w-full disabled:opacity-60"
        >
          {faceCargando ? "Esperando Face ID…" : "Entrar con Face ID"}
        </button>
        {faceError ? (
          <p role="alert" className="text-sm font-semibold text-[var(--anc-bad)]">
            {faceError}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={claveAction} className="flex flex-col gap-3" autoComplete="on">
      <label className="sr-only" htmlFor="email">Correo</label>
      <input id="email" name="email" type="email" autoComplete="username" required placeholder="Correo" className={field} />
      <label className="sr-only" htmlFor="password">Clave</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required placeholder="Clave" className={field} />
      <button type="submit" disabled={claveCargando} className="neon neon--lg mt-1 w-full disabled:opacity-60">
        {claveCargando ? "Comprobando…" : "Continuar"}
      </button>
      {clave && !clave.ok ? (
        <p role="alert" className="text-sm font-semibold text-[var(--anc-bad)]">
          {clave.error}
        </p>
      ) : null}
    </form>
  );
}
