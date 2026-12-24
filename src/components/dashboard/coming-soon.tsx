"use client";

/**
 * TIDO dashboard: lo que viene ("Próximamente") con un botón "Avísame" por función.
 * Sin precios: mientras no se pueda pagar, no se promete ninguno.
 */
import { useState, useTransition } from "react";
import { COMING_SOON_FEATURES, type FeatureId } from "@/lib/coming-soon";
import { setFeatureInterest } from "@/app/dashboard/proximamente/actions";

/** [ready]: lo que esta productora ya tiene y no hay que anunciarle. */
export default function ComingSoon({ initial, ready = [] }: { initial: FeatureId[]; ready?: FeatureId[] }) {
  const [wanted, setWanted] = useState<Set<FeatureId>>(() => new Set(initial));
  const [pendingId, setPendingId] = useState<FeatureId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(id: FeatureId) {
    const next = !wanted.has(id);
    setError(null);
    setPendingId(id);
    startTransition(async () => {
      const result = await setFeatureInterest(id, next);
      if (result.ok) {
        setWanted((current) => {
          const copy = new Set(current);
          if (result.wanted) copy.add(id);
          else copy.delete(id);
          return copy;
        });
      } else {
        setError(result.error);
      }
      setPendingId(null);
    });
  }

  return (
    <section aria-labelledby="proximamente" className="mt-12">
      <h2 id="proximamente" className="font-mono text-[11px] font-bold text-[var(--anc-muted-text)]">
        Próximamente en TIDO
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {COMING_SOON_FEATURES.filter((feature) => !ready.includes(feature.id)).map((feature) => {
          const on = wanted.has(feature.id);
          const busy = pendingId === feature.id;
          return (
            <li key={feature.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4">
              <div>
                <p className="flex items-center gap-2 text-base font-semibold text-white">
                  {feature.title}
                  <span className="rounded-full border border-white/20 px-2 py-0.5 font-mono text-xs font-bold text-neutral-300">
                    Pronto
                  </span>
                </p>
                <p className="mt-1 text-sm text-[var(--anc-muted-text)]">{feature.blurb}</p>
              </div>
              <button
                type="button"
                onClick={() => toggle(feature.id)}
                disabled={busy}
                aria-pressed={on}
                className={`mt-auto inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition active:scale-[.98] disabled:opacity-60 ${
                  on
                    ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200"
                    : "border-white/20 text-white hover:border-[var(--anc-accent-light)] hover:text-[var(--anc-accent-light)]"
                }`}
              >
                {busy ? "Guardando…" : on ? "Te avisaremos ✓" : "Avísame"}
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      ) : null}
    </section>
  );
}
