import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCheckoutMode, type CheckoutMode } from "@/lib/guest-checkout";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = SupabaseClient<any, any, any>;

/**
 * Cómo compra el público de una productora (migración 0016). Lectura tolerante,
 * igual que la de suspensión: si la columna aún no existe o la consulta falla,
 * se trata como "con cuenta de Google" (lo de siempre) para no romper nada.
 */
export async function readCheckoutMode(client: AnyClient, organizerId: string): Promise<CheckoutMode> {
  try {
    const { data, error } = await client.from("profiles").select("checkout_mode").eq("id", organizerId).maybeSingle();
    if (error || !data) return "login";
    return parseCheckoutMode((data as { checkout_mode?: unknown }).checkout_mode);
  } catch {
    return "login";
  }
}

/** Lo mismo para varias productoras a la vez (la Cartelera). Las que no se pueden leer quedan en 'login'. */
export async function readCheckoutModes(client: AnyClient, organizerIds: string[]): Promise<Map<string, CheckoutMode>> {
  const modes = new Map<string, CheckoutMode>();
  if (organizerIds.length === 0) return modes;
  try {
    const { data, error } = await client.from("profiles").select("id, checkout_mode").in("id", organizerIds);
    if (error || !data) return modes;
    for (const row of data as { id: string; checkout_mode?: unknown }[]) {
      modes.set(row.id, parseCheckoutMode(row.checkout_mode));
    }
  } catch {
    // Sin la opción: todo queda "con cuenta".
  }
  return modes;
}
