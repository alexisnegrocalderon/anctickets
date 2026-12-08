import type { Metadata } from "next";
import IngresoForm from "./ingreso-form";
import "../../panel-theme.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ingreso",
  robots: { index: false, follow: false, nocache: true },
};

/** Ingreso único de administración (clave + Face ID). Sin enlaces desde el sitio. */
export default function IngresoPage() {
  return (
    <div className="anc-panel flex min-h-dvh items-center justify-center bg-[var(--anc-bg)] px-4 text-[var(--anc-text)]">
      <main className="w-full max-w-sm">
        <h1 className="mb-1">Ingreso</h1>
        <p className="mb-6 text-sm text-[var(--anc-muted-text)]">Administración ANC Tickets</p>
        <IngresoForm />
      </main>
    </div>
  );
}
