import type { Metadata } from "next";
import Link from "next/link";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import Tico from "@/components/tico";
import "./panel-theme.css";

export const metadata: Metadata = { title: "No encontramos esta página — ANC Tickets" };

export default function NotFound() {
  return (
    <main className="anc-panel anc-liquid flex min-h-dvh items-center justify-center bg-[var(--anc-bg)] px-4 text-center text-white">
      <LiquidWallpaper />
      <div className="lg flex w-full max-w-md flex-col items-center gap-5 rounded-[28px] px-6 py-8">
      <Tico pose="lentes" width={190} priority />
      <div>
        <p className="font-mono text-xs font-bold uppercase tracking-[.2em] text-[var(--anc-vermilion)]">Error 404</p>
        <h1 className="mt-2 text-3xl leading-tight">Esta página no existe</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--anc-muted-text)]">
          Puede que el link esté mal escrito o que el evento ya no esté disponible. Tico te lleva a un lugar seguro.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/eventos" className="anc-fab anc-on-dark inline-flex min-h-11 items-center rounded-full px-5 font-bold text-white">
          Ver próximos eventos
        </Link>
        <Link href="/" className="lg inline-flex min-h-11 items-center rounded-full px-5 font-bold">
          Ir al inicio
        </Link>
      </div>
      </div>
    </main>
  );
}
