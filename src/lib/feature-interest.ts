import { getClaimsUser, getSupabase } from "@/lib/auth";
import type { FeatureId } from "@/lib/coming-soon";

/** ¿Esta productora ya pidió que le avisemos? Si no se puede leer, false: el botón igual funciona. */
export async function getFeatureWanted(feature: FeatureId): Promise<boolean> {
  const user = await getClaimsUser();
  if (!user) return false;
  const supabase = await getSupabase();
  const { data } = await supabase.from("feature_interest").select("feature").eq("organizer_id", user.id).eq("feature", feature).maybeSingle();
  return data !== null;
}
