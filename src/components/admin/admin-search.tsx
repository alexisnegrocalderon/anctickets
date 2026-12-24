"use client";

/**
 * Buscador de productoras (administración). Se abre desde «Buscar» del menú:
 * escribes un nombre o correo y los resultados aparecen al instante; tocar uno abre
 * su ficha. «Ver todas» lleva a la lista completa con filtros.
 */
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { searchOrganizers, type OrganizerHit } from "@/app/admin/(panel)/search-actions";

export default function AdminSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<OrganizerHit[] | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Búsqueda con una pequeña espera para no consultar en cada letra.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const id = window.setTimeout(() => {
      startTransition(async () => {
        const result = await searchOrganizers(q);
        if (!cancelled) setHits(result);
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [q, open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label="Buscar productora"
      className="anc-panel anc-liquid tido-work anc-search m-auto mt-[12vh] w-[min(92vw,34rem)] rounded-[28px] border border-[var(--anc-border)] bg-transparent p-0 text-[var(--anc-text)] backdrop:bg-black/30 backdrop:backdrop-blur-sm"
    >
      <div className="lg rounded-[28px] p-3">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={80}
            autoComplete="off"
            placeholder="Buscar productora por nombre o correo"
            aria-label="Buscar productora por nombre o correo"
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-[var(--anc-border-dark)] bg-[var(--anc-fill)] px-4 text-base text-[var(--anc-text)] placeholder:text-[var(--anc-muted-text)] focus:border-[var(--anc-accent)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 shrink-0 rounded-2xl px-3 text-sm font-semibold text-[var(--anc-muted-text)]"
          >
            Cerrar
          </button>
        </div>

        <ul className="mt-2 flex max-h-[52vh] flex-col gap-1 overflow-y-auto" aria-busy={pending}>
          {hits === null ? (
            <li className="px-3 py-4 text-sm text-[var(--anc-muted-text)]">Cargando…</li>
          ) : hits.length === 0 ? (
            <li className="px-3 py-4 text-sm text-[var(--anc-muted-text)]">Ninguna productora coincide con «{q.trim()}».</li>
          ) : (
            hits.map((h) => (
              <li key={h.id}>
                <Link
                  href={`/admin/productoras/${h.id}`}
                  onClick={onClose}
                  className="flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2 hover:bg-[var(--anc-fill)]"
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-extrabold ${
                      h.mp ? "anc-fab anc-on-dark text-white" : "bg-[var(--anc-fill)] text-[var(--anc-muted-text)]"
                    }`}
                  >
                    {h.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{h.name}</span>
                    <span className="block truncate text-xs text-[var(--anc-muted-text)]">{h.email}</span>
                  </span>
                  {h.suspended ? (
                    <span className="shrink-0 rounded-full bg-[var(--anc-bad-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--anc-bad)]">Suspendida</span>
                  ) : h.mp ? null : (
                    <span className="shrink-0 rounded-full bg-[var(--anc-fill)] px-2 py-0.5 text-[11px] font-bold text-[var(--anc-muted-text)]">Sin MP</span>
                  )}
                </Link>
              </li>
            ))
          )}
        </ul>

        <Link
          href={q.trim() ? `/admin/productoras?q=${encodeURIComponent(q.trim())}` : "/admin/productoras"}
          onClick={onClose}
          className="mt-1 flex min-h-11 items-center justify-center rounded-2xl text-sm font-semibold text-[var(--anc-at)]"
        >
          Ver todas las productoras
        </Link>
      </div>
    </dialog>
  );
}
