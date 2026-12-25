"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isFeatureId } from "@/lib/coming-soon";

export type InterestResult = { ok: true; wanted: boolean } | { ok: false; error: string };

/**
 * Pide (o quita) el aviso de una función que todavía no sale. Solo toca la
 * tabla `feature_interest` de la propia productora (la política RLS lo exige
 * además): no lee ni escribe pedidos, entradas ni pagos.
 */
export async function setFeatureInterest(feature: string, wanted: boolean): Promise<InterestResult> {
  if (!isFeatureId(feature)) return { ok: false, error: "No reconocemos esa función." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Inicia sesión para pedir el aviso." };

  const { error } = wanted
    ? await supabase
        .from("feature_interest")
        .upsert({ organizer_id: user.id, feature }, { onConflict: "organizer_id,feature", ignoreDuplicates: true })
    : await supabase.from("feature_interest").delete().eq("organizer_id", user.id).eq("feature", feature);

  if (error) {
    // 42P01: la migración 0018 todavía no está aplicada. No es culpa de la productora.
    const missing = error.code === "42P01" || /feature_interest|schema cache/i.test(error.message);
    return { ok: false, error: missing ? "Esto aún no está disponible. Inténtalo más tarde." : "No pudimos guardar tu aviso. Inténtalo de nuevo." };
  }

  revalidatePath("/dashboard", "layout");
  return { ok: true, wanted };
}
