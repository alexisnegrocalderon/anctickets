/* eslint-disable @next/next/no-img-element -- ImageResponse (satori) dibuja <img>; next/image no aplica */
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { SHARE, fetchPosterDataUri, getShareFonts, logoImage } from "@/lib/brand-assets";
import type { Event } from "@/lib/database.types";
import { eventInstant } from "@/lib/event-date";
import { resolveEventTheme } from "@/lib/event-themes";
import { formatChileDate } from "@/lib/tiers";

export const runtime = "nodejs";

const SIZE = { width: 1080, height: 1920 };

type Row = Pick<Event, "title" | "venue" | "event_date" | "image_url" | "theme" | "accent_color">;

/**
 * Imagen vertical (1080×1920) lista para subir a una historia de Instagram:
 * el flyer de fondo, la fecha, el nombre, el lugar y "Entradas en <link>".
 * Es pública y solo existe para eventos publicados (lee con la llave pública,
 * así que la seguridad a nivel de fila oculta los borradores). No toca pedidos
 * ni pagos.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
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

  if (!data) return new Response("Evento no encontrado", { status: 404 });

  const logo = logoImage(96);
  const photo = await fetchPosterDataUri(data.image_url, SIZE);
  const theme = resolveEventTheme(data.theme, data.accent_color);
  const poster = { fontFamily: "Poster", fontWeight: 800, fontStyle: "italic" as const, textTransform: "uppercase" as const, letterSpacing: "-0.02em" };
  const when = formatChileDate(eventInstant(data.event_date));
  const title = data.title;
  const titleSize = title.length > 34 ? 78 : title.length > 20 ? 100 : 128;
  const host = new URL(request.url).host;
  const link = `${host}/${slug}`;

  const image = new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: SHARE.graphite, fontFamily: "Hanken",
          backgroundImage: `linear-gradient(160deg, ${theme.from} 0%, ${theme.to} 80%)`,
        }}
      >
        {photo ? (
          <img src={photo} alt="" width={SIZE.width} height={SIZE.height} style={{ position: "absolute", inset: 0, objectFit: "cover" }} />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,.25) 48%, rgba(0,0,0,.84) 66%, rgba(0,0,0,.96) 100%)",
          }}
        />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "120px 80px 150px", height: "100%", width: "100%" }}>
          <img src={logo.src} alt="" width={logo.width} height={logo.height} />

          <div style={{ display: "flex", flexDirection: "column" }}>
            {when ? (
              <span style={{ fontSize: 56, fontWeight: 700, color: SHARE.green, textShadow: "0 2px 18px rgba(0,0,0,.7)" }}>{when}</span>
            ) : null}
            <span style={{ ...poster, fontSize: titleSize, lineHeight: 1, color: "#ffffff", marginTop: 12, textShadow: "0 4px 34px rgba(0,0,0,.7)" }}>
              {title}
            </span>
            {data.venue ? (
              <span style={{ marginTop: 22, fontSize: 48, fontWeight: 500, color: "#f2f2f2", textShadow: "0 2px 16px rgba(0,0,0,.7)" }}>{data.venue}</span>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
              <span style={{ display: "flex", fontSize: 44, fontWeight: 700, color: SHARE.ink, backgroundColor: SHARE.green, padding: "22px 42px", borderRadius: 32, alignSelf: "flex-start" }}>
                Entradas en el link
              </span>
              <span style={{ marginTop: 24, fontSize: 40, fontWeight: 500, color: "#ffffff", textShadow: "0 2px 14px rgba(0,0,0,.7)" }}>{link}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...SIZE, fonts: await getShareFonts() },
  );

  // Se descarga con nombre propio y se cachea un rato: es la misma imagen para todos.
  image.headers.set("Content-Disposition", `inline; filename="${slug}-historia.png"`);
  image.headers.set("Cache-Control", "public, max-age=300, s-maxage=300");
  return image;
}
