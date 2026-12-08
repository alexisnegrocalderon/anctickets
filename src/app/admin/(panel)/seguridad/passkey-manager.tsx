"use client";

import { useCallback, useEffect, useState } from "react";
import { createPasskeyClient } from "@/lib/supabase/client";

type Passkey = { id: string; friendly_name?: string; created_at: string; last_used_at?: string };

export default function PasskeyManager() {
  const [lista, setLista] = useState<Passkey[] | null>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const cargar = useCallback(async () => {
    const { data, error } = await createPasskeyClient().auth.passkey.list();
    if (error) {
      setLista([]);
      setMensaje({ ok: false, texto: "No se pudieron leer las passkeys. ¿Está activada la función en Supabase?" });
      return;
    }
    setLista(data ?? []);
  }, []);

  useEffect(() => {
    // Carga inicial desde Supabase; los estados se actualizan al resolver.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function registrar() {
    setTrabajando(true);
    setMensaje(null);
    try {
      const { error } = await createPasskeyClient().auth.registerPasskey();
      if (error) setMensaje({ ok: false, texto: "No se pudo registrar el Face ID (se canceló o este dispositivo no lo permite)." });
      else setMensaje({ ok: true, texto: "Face ID registrado en este dispositivo." });
      await cargar();
    } finally {
      setTrabajando(false);
    }
  }

  async function borrar(id: string) {
    if (!window.confirm("¿Quitar este dispositivo? Ya no podrá usarse para entrar.")) return;
    setTrabajando(true);
    const { error } = await createPasskeyClient().auth.passkey.delete({ passkeyId: id });
    setMensaje(error ? { ok: false, texto: "No se pudo quitar." } : { ok: true, texto: "Dispositivo quitado." });
    await cargar();
    setTrabajando(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={registrar} disabled={trabajando} className="neon w-full disabled:opacity-60 sm:w-auto sm:self-start">
        Registrar Face ID en este dispositivo
      </button>
      {mensaje ? (
        <p role="status" className={`text-sm font-semibold ${mensaje.ok ? "text-[var(--anc-ok)]" : "text-[var(--anc-bad)]"}`}>
          {mensaje.texto}
        </p>
      ) : null}
      {lista && lista.length > 0 ? (
        <ul className="divide-y divide-[var(--anc-border)] rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] px-4">
          {lista.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0">
                <span className="block font-semibold">{p.friendly_name ?? "Dispositivo"}</span>
                <span className="block text-[var(--anc-muted-text)]">
                  Registrado {new Date(p.created_at).toLocaleDateString("es-CL")}
                  {p.last_used_at ? ` · usado ${new Date(p.last_used_at).toLocaleDateString("es-CL")}` : ""}
                </span>
              </span>
              <button type="button" onClick={() => borrar(p.id)} disabled={trabajando} className="shrink-0 font-semibold text-[var(--anc-bad)] disabled:opacity-50">
                Quitar
              </button>
            </li>
          ))}
        </ul>
      ) : lista ? (
        <p className="text-sm text-[var(--anc-muted-text)]">Todavía no hay dispositivos con Face ID.</p>
      ) : null}
    </div>
  );
}
