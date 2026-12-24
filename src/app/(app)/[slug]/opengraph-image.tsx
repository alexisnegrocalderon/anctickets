 
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { SHARE, fetchPosterDataUri, getShareFonts, logoImage, tidoImage } from "@/lib/brand-assets";
import type { Event } from "@/lib/database.types";
import { eventInstant } from "@/lib/event-date";
import { resolveEventTheme } from "@/lib/event-themes";
import { formatChileDate } from "@/lib/tiers";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Evento en TIDO Tickets";

type Row = Pick<Event, "title" | "venue" | "event_date" | "image_url" | "theme" | "accent_color">;

/**
 * Tarjeta al compartir el link de un evento: su afiche de fondo (o los colores
 * de su tema si no tiene imagen), la fecha, el nombre y el lugar, con la marca
 * TIDO Tickets. Lee con la llave pública: solo eventos publicados (RLS).
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("events")
    .select("title, venue, event_date, image_url, theme, accent_color")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle<Row>();

  const logo = logoImage(62);
  const poster = { fontFamily: "Poster", fontWeight: 800, fontStyle: "italic" as const, textTransform: "uppercase" as const, letterSpacing: "-0.02em" };

  // Evento que no existe o no está publicado: tarjeta de marca, sin datos.
  const title = data?.title ?? "TIDO Tickets";
  const theme = data
    ? resolveEventTheme(data.theme, data.accent_color)
    : { from: "#2f312d", to: SHARE.graphite, ink: SHARE.bone, text: SHARE.green };
  const photo = data ? await fetchPosterDataUri(data.image_url) : null;
  const when = data ? formatChileDate(eventInstant(data.event_date)) : "";
  const titleSize = title.length > 34 ? 60 : title.length > 20 ? 76 : 98;

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: SHARE.graphite, fontFamily: "Hanken",
          backgroundImage: `linear-gradient(155deg, ${theme.from} 0%, ${theme.to} 78%)`,
        }}
      >
        {photo ? <img src={photo} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, objectFit: "cover" }} /> : null}
        {/* Degradado oscuro: el texto se lee sobre cualquier afiche. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.74) 0%, rgba(0,0,0,.05) 30%, rgba(0,0,0,.35) 44%, rgba(0,0,0,.86) 68%, rgba(0,0,0,.96) 100%)",
          }}
        />

        {/* Tido firma la tarjeta desde la esquina. */}
        <img src={tidoImage("feliz")} alt="" width={196} height={196} style={{ position: "absolute", right: 44, bottom: 40 }} />

        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "44px 60px 50px", height: "100%", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <img src={logo.src} alt="" width={logo.width} height={logo.height} />
            {data ? (
              <div style={{ display: "flex", fontSize: 27, fontWeight: 700, color: SHARE.ink, backgroundColor: SHARE.green, padding: "13px 26px", borderRadius: 20 }}>
                Compra tus entradas
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {when ? (
              <span style={{ fontSize: 38, fontWeight: 700, color: SHARE.green, textShadow: "0 2px 16px rgba(0,0,0,.7)" }}>{when}</span>
            ) : null}
            <span style={{ ...poster, fontSize: titleSize, lineHeight: 1, color: "#ffffff", marginTop: 8, textShadow: "0 4px 30px rgba(0,0,0,.65)", maxWidth: 820 }}>
              {title}
            </span>
            {data?.venue ? (
              <span style={{ marginTop: 14, fontSize: 33, fontWeight: 500, color: "#f2f2f2", textShadow: "0 2px 14px rgba(0,0,0,.7)" }}>{data.venue}</span>
            ) : null}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await getShareFonts() },
  );
}
