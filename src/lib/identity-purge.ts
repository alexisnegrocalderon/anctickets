import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = SupabaseClient<any, any, any>;

/** Días que se conservan los datos de una compra que NO se concretó (por si el pago se confirma tarde). */
export const ABANDONED_RETENTION_DAYS = 7;

/**
 * Borra el RUT/pasaporte y demás datos guardados de compras que no se concretaron
 * (vencidas, canceladas o rechazadas) hace más de {@link ABANDONED_RETENTION_DAYS} días:
 * si nunca hubo entrada, no hay para qué conservar datos personales. Las compras
 * aprobadas no se tocan. Nunca lanza: el cron sigue aunque esto falle.
 */
export async function purgeAbandonedIdentity(admin: AnyClient, now = new Date()): Promise<{ orders: number }> {
  try {
    const cutoff = new Date(now.getTime() - ABANDONED_RETENTION_DAYS * 24 * 3600_000).toISOString();
    const { data, error } = await admin
      .from("orders")
      .select("id")
      .in("status", ["expired", "cancelled", "rejected"])
      .lt("updated_at", cutoff)
      .limit(500);
    if (error || !data || data.length === 0) return { orders: 0 };

    const ids = (data as { id: string }[]).map((o) => o.id);
    const a = await admin.from("order_attendees").delete().in("order_id", ids);
    const b = await admin.from("order_buyer_details").delete().in("order_id", ids);
    if (a.error || b.error) {
      console.error("Limpieza de datos de compras no concretadas falló:", a.error?.message ?? b.error?.message);
      return { orders: 0 };
    }
    return { orders: ids.length };
  } catch (err) {
    console.error("Limpieza de datos de compras no concretadas falló:", err instanceof Error ? err.message : "error");
    return { orders: 0 };
  }
}
