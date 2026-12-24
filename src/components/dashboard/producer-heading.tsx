"use client";

import { usePathname } from "next/navigation";

/** Rótulo "Productora · nombre" sobre cada página del panel; en Inicio lo reemplaza el saludo. */
export default function ProducerHeading({ name }: { name: string }) {
  const pathname = usePathname();
  if (pathname === "/dashboard") return null;
  return (
    <>
      <p className="font-mono text-[11px] font-bold text-[var(--anc-accent)]">Productora</p>
      <p className="mt-1 truncate font-display text-lg text-[var(--anc-muted-text)]">{name}</p>
    </>
  );
}
