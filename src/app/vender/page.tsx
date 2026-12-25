import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import Vender from "@/components/vender/vender";
import { posEnabled } from "@/lib/pos/db";
import "../panel-theme.css";

export const metadata: Metadata = {
  title: "Vender | TIDO",
  robots: { index: false },
  manifest: "/vender.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "TIDO Caja" },
};

/** La caja para vender desde cualquier navegador. No pide cuenta: el equipo se conecta con un código y cada persona entra con su PIN. */
export default async function Page() {
  await connection();
  if (!posEnabled()) notFound();
  return (
    <div className="anc-panel anc-liquid tido-work">
      <LiquidWallpaper />
      <Vender />
    </div>
  );
}
