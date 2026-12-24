import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminAccess } from "@/lib/admin";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import IngresoForm from "./ingreso-form";
import "../panel-theme.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ingreso",
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" as const, title: "TIDO Admin" },
  robots: { index: false, follow: false, nocache: true },
};

/** Ingreso único de administración (clave + Face ID). Sin enlaces desde el sitio. */
export default async function IngresoPage() {
  // Si ya entraste (pase vigente), la app de inicio pasa directo al panel.
  const { decision } = await getAdminAccess();
  if (decision === "allow") redirect("/admin");
  return (
    <div className="anc-panel anc-liquid tido-work flex min-h-dvh items-center justify-center bg-[var(--anc-bg)] px-4 text-[var(--anc-text)]">
      <LiquidWallpaper />
      <main className="lg w-full max-w-sm rounded-[28px] p-6">
        <h1 className="mb-1">Ingreso</h1>
        <p className="mb-6 text-sm text-[var(--anc-muted-text)]">Administración TIDO Tickets</p>
        <IngresoForm />
      </main>
    </div>
  );
}
