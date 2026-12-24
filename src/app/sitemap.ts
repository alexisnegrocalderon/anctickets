import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { absoluteUrl } from "@/lib/seo";
import { SEO_PAGES } from "@/lib/seo-pages";

/** Se regenera cada hora: un evento nuevo aparece en el mapa sin redeploy. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/productores"), lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/eventos"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/planes"), lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...SEO_PAGES.map((p) => ({
      url: absoluteUrl(p.path),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: absoluteUrl("/terminos"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/privacidad"), changeFrequency: "yearly", priority: 0.2 },
  ];

  // Si la base no responde (o falta la clave al compilar), el mapa sale igual, sin eventos.
  try {
    const { data } = await createAdminClient()
      .from("events")
      .select("slug, updated_at")
      .eq("status", "published")
      .order("event_date", { ascending: true })
      .limit(5000);
    const events: MetadataRoute.Sitemap = (data ?? []).map((e) => ({
      url: absoluteUrl(`/${e.slug}`),
      lastModified: new Date(e.updated_at),
      changeFrequency: "daily",
      priority: 0.7,
    }));
    return [...fixed, ...events];
  } catch {
    return fixed;
  }
}
