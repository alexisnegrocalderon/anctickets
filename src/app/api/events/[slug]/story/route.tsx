/* eslint-disable @next/next/no-img-element -- ImageResponse (satori) dibuja <img>; next/image no aplica */
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { fetchPosterDataUri, getMarkDataUri, getPosterFont } from "@/lib/brand-assets";
import type { Event } from "@/lib/database.types";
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

  const [mark, anton, photo] = await Promise.all([
    getMarkDataUri(),
    getPosterFont(),
    fetchPosterDataUri(data.image_url, SIZE),
  ]);
  const theme = resolveEventTheme(data.theme, data.accent_color);
  const poster = { fontFamily: "Anton", fontWeight: 400, textTransform: "uppercase" as const };
  const when = formatChileDate(data.event_date);
  const title = data.title;
  const titleSize = title.length > 34 ? 104 : title.length > 20 ? 136 : 168;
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
          backgroundColor: "#141414",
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
            backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,.35) 52%, rgba(0,0,0,.94) 100%)",
          }}
        />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "120px 80px 150px", height: "100%", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", ...poster, fontSize: 48, letterSpacing: "0.06em" }}>
            <img src={mark} alt="" width={72} height={72} style={{ marginRight: 18 }} />
            <span style={{ color: "#ffffff" }}>ANC</span>
            <span style={{ color: "#fc4c13", marginLeft: 14 }}>TICKETS</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {when ? (
              <span style={{ ...poster, fontSize: 64, letterSpacing: "0.04em", color: "#ffd60a", textShadow: "0 2px 18px rgba(0,0,0,.7)" }}>{when}</span>
            ) : null}
            <span style={{ ...poster, fontSize: titleSize, lineHeight: 0.95, color: "#ffffff", marginTop: 10, textShadow: "0 4px 34px rgba(0,0,0,.7)" }}>
              {title}
            </span>
            {data.venue ? (
              <span style={{ marginTop: 22, fontSize: 48, fontWeight: 600, color: "#f2f2f2", textShadow: "0 2px 16px rgba(0,0,0,.7)" }}>{data.venue}</span>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
              <span style={{ display: "flex", ...poster, fontSize: 44, letterSpacing: "0.05em", color: "#1d1d1d", backgroundColor: "#fc4c13", padding: "16px 40px", borderRadius: 999, alignSelf: "flex-start" }}>
                Entradas en el link
              </span>
              <span style={{ marginTop: 24, fontSize: 40, fontWeight: 600, color: "#ffffff", textShadow: "0 2px 14px rgba(0,0,0,.7)" }}>{link}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...SIZE, fonts: [{ name: "Anton", data: anton, weight: 400, style: "normal" }] },
  );

  // Se descarga con nombre propio y se cachea un rato: es la misma imagen para todos.
  image.headers.set("Content-Disposition", `inline; filename="${slug}-historia.png"`);
  image.headers.set("Cache-Control", "public, max-age=300, s-maxage=300");
  return image;
}
