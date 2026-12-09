"use client";

import { usePathname } from "next/navigation";

/** Rótulo "Productora · nombre" sobre cada página del panel; en Inicio lo reemplaza el saludo. */
export default function ProducerHeading({ name }: { name: string }) {
  const pathname = usePathname();
  if (pathname === "/dashboard") return null;
  return (
    <>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[.2em] text-[var(--anc-vermilion)]">Productora</p>
      <p className="mt-1 truncate font-display text-lg uppercase text-[var(--anc-muted-text)]">{name}</p>
    </>
  );
}
