 
import { ImageResponse } from "next/og";
import { SHARE, getShareFonts, logoImage, tidoImage } from "@/lib/brand-assets";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "TIDO Tickets: descubre eventos, compra entradas o crea el tuyo";

/** Tarjeta al compartir el link principal (WhatsApp, Instagram, etc.): el logo, la frase y Tido. */
export default async function Image() {
  const logo = logoImage(92);
  return new ImageResponse(
    (
      <div style={{ height: "100%", width: "100%", display: "flex", position: "relative", overflow: "hidden", backgroundColor: SHARE.graphite, color: SHARE.bone, fontFamily: "Hanken" }}>
        {/* Las dos barras del logo, enormes y apenas visibles. */}
        {[610, 850].map((left) => (
          <div key={left} style={{ position: "absolute", top: -160, left, width: 150, height: 950, borderRadius: 40, transform: "rotate(24deg)", backgroundColor: "#262824" }} />
        ))}
        <img src={tidoImage("guino")} alt="" width={430} height={430} style={{ position: "absolute", right: 56, top: 112 }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px 60px", height: "100%", width: 780 }}>
          <img src={logo.src} alt="" width={logo.width} height={logo.height} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 92, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.035em" }}>¿Qué haces</span>
            <span style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.035em", color: SHARE.green }}>este viernes?</span>
            <span style={{ marginTop: 24, fontSize: 31, fontWeight: 500, lineHeight: 1.35, color: SHARE.muted }}>Descubre eventos, compra entradas o crea el tuyo en 2 minutos.</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await getShareFonts() },
  );
}
