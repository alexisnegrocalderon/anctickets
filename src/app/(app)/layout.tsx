import { Suspense, type ReactNode } from "react";
import "../panel-theme.css";
import SiteHeader, { SiteHeaderFallback } from "@/components/site-header";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="anc-panel anc-liquid anc-site flex min-h-dvh flex-col bg-[var(--anc-bg)] text-white">
      <LiquidWallpaper />
      {/* El encabezado espera al usuario; el resto de la pantalla (y su esqueleto) no. */}
      <Suspense fallback={<SiteHeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
