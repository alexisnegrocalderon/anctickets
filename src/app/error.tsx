"use client";

import Link from "next/link";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import Tico from "@/components/tico";
import "./panel-theme.css";

/** Algo falló al mostrar la página. No muestra el detalle técnico a las personas. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="anc-panel anc-liquid flex min-h-dvh items-center justify-center bg-[var(--anc-bg)] px-4 text-center text-white">
      <LiquidWallpaper />
      <div className="lg flex w-full max-w-md flex-col items-center gap-5 rounded-[28px] px-6 py-8">
      <Tico pose="idle" width={170} />
      <div>
        <h1 className="text-3xl leading-tight">Ups, algo falló</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--anc-muted-text)]">
          No fue tu culpa. Inténtalo de nuevo; si sigue pasando, avísale a ANC.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="anc-fab anc-on-dark inline-flex min-h-11 items-center rounded-full px-5 font-bold text-white"
        >
          Reintentar
        </button>
        <Link href="/" className="lg inline-flex min-h-11 items-center rounded-full px-5 font-bold">
          Ir al inicio
        </Link>
      </div>
      </div>
    </main>
  );
}
