"use client";

import { useId, useState, type ReactNode } from "react";

export interface HomeStackItem {
  id: string;
  title: string;
  /** Resumen corto a la derecha de la barra (se ve aunque la tarjeta esté cerrada). */
  summary: string;
  icon: ReactNode;
  content: ReactNode;
}

/**
 * Inicio en el celular: las secciones van apiladas como barras de vidrio y solo una
 * queda abierta a la vez, para que todo quepa en la pantalla sin bajar tanto.
 */
export default function HomeStack({
  items,
  initial,
  desktopOpen = false,
}: {
  items: HomeStackItem[];
  initial?: string;
  /** En escritorio (>=1024px) todas quedan abiertas y la barra deja de plegarse. */
  desktopOpen?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(initial ?? items[0]?.id ?? null);
  const base = useId();

  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const expanded = open === item.id;
        const headId = `${base}-${item.id}-h`;
        const bodyId = `${base}-${item.id}-b`;
        return (
          <section key={item.id} className="lg min-w-0 overflow-hidden rounded-[22px]">
            <h2 className="m-0">
              <button
                type="button"
                id={headId}
                aria-expanded={expanded}
                aria-controls={bodyId}
                onClick={() => setOpen(expanded ? null : item.id)}
                className={`flex min-h-[52px] w-full items-center gap-3 px-3.5 text-left ${desktopOpen ? "lg:pointer-events-none lg:min-h-[60px] lg:px-5" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] ${
                    expanded ? "anc-fab anc-on-dark text-white" : "bg-[var(--anc-fill)] text-[var(--anc-vermilion)]"
                  }`}
                >
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{item.title}</span>
                <span className="max-w-[45%] truncate text-[12.5px] font-semibold text-[var(--anc-muted-text)]">{item.summary}</span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--anc-muted-text)] transition-transform duration-200 ${expanded ? "rotate-180" : ""} ${desktopOpen ? "lg:hidden" : ""}`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </h2>
            <div
              id={bodyId}
              role="region"
              aria-labelledby={headId}
              className={`px-3.5 pb-3.5 ${expanded ? "" : "hidden"} ${desktopOpen ? "lg:block lg:px-5 lg:pb-5" : ""}`}
            >
              {item.content}
            </div>
          </section>
        );
      })}
    </div>
  );
}
