"use client";

import { useState, useTransition } from "react";
import { setFeatureInterest } from "@/app/dashboard/proximamente/actions";

/** "Avísame" de una función bloqueada. Se puede quitar tocando de nuevo. */
export default function NotifyButton({ feature, initial }: { feature: "caja" | "smart"; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className="neon min-h-12 rounded-[18px] px-6 text-sm"
        aria-pressed={on}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await setFeatureInterest(feature, !on).catch(() => ({ ok: false as const, error: "No pudimos guardar tu aviso. Inténtalo de nuevo." }));
            if (result.ok) setOn(result.wanted);
            setError(result.ok ? null : result.error);
          })
        }
      >
        {pending ? "Guardando…" : on ? "Te avisaremos ✓" : "Avísame cuando salga"}
      </button>
      {error ? <p role="alert" className="w-full text-sm text-red-400">{error}</p> : null}
    </>
  );
}
