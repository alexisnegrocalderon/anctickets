"use client";

/** "Eventos" del encabezado de la portada: la entrada a la cartelera para quien viene a comprar. */
import Link from "next/link";
import { useEffect } from "react";
import { track } from "./track";

export default function EventsLink() {
  useEffect(() => track("puertas_vista"), []);

  return (
    <Link href="/eventos" className="hdr-link" onClick={() => track("puerta_eventos")}>
      Eventos
    </Link>
  );
}
