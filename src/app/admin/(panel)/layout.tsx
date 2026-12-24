import type { Metadata } from "next";
import { getAdminAccess, requireAdmin } from "@/lib/admin";
import Link from "next/link";
import DashboardNav from "@/components/dashboard/dashboard-nav";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import "../../panel-theme.css";

export const dynamic = "force-dynamic";

/**
 * El título y el robots solo se ponen si quien pide la página es admin: un 404 para otra persona
 * no debe delatar que /admin existe (el <title> del 404 saldría igual al de cualquier
 * ruta inexistente). Tampoco se agrega para una sesión con clave sola sin código.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { decision } = await getAdminAccess();
  // Quien no puede entrar (no admin, o clave sola) no recibe nada: la 404 sale igual para todos.
  return decision === "allow" ? { title: "Administración TIDO", manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" as const, title: "TIDO Admin" }, robots: { index: false, follow: false, nocache: true } } : {};
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Primera barrera: si no es admin, 404 antes de renderizar nada. Cada página y
  // cada acción vuelve a comprobarlo por su cuenta.
  await requireAdmin();

  return (
    <div className="anc-panel anc-liquid tido-work min-h-dvh bg-[var(--anc-bg)] text-[var(--anc-text)] md:flex">
      <LiquidWallpaper />
      <div className="anc-progress" aria-hidden="true" />
      <DashboardNav area="admin" />
      <main className="relative min-w-0 flex-1 px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] md:px-8 md:pb-12 md:pt-10 lg:px-12">
        {/* Celular: Seguridad y «Mi panel» van en el botón TIDO (la barra inferior lleva lo diario). */}
        <details className="anc-admin-menu absolute right-4 top-[calc(1.25rem+env(safe-area-inset-top))] z-30 md:hidden">
          <summary
            aria-label="Tu cuenta: Seguridad y Mi panel"
            className="anc-fab anc-on-dark grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full text-[12px] font-extrabold text-white [&::-webkit-details-marker]:hidden"
          >
            TIDO
          </summary>
          <div className="lg absolute right-0 mt-2 flex w-48 flex-col overflow-hidden rounded-2xl p-1.5">
            <Link href="/admin/seguridad" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold">
              Seguridad
            </Link>
            <Link href="/dashboard" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold">
              Mi panel de productora
            </Link>
          </div>
        </details>
        <div className="anc-admin-content mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
