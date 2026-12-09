"use server";

import { requireAdmin } from "@/lib/admin";
import { getOrganizerRows } from "@/lib/admin-data";
import { filterOrganizers, sortOrganizers } from "@/lib/admin-stats";

export type OrganizerHit = { id: string; name: string; email: string; mp: boolean; suspended: boolean };

/**
 * Buscador del menú de administración: hasta 8 productoras por nombre o correo.
 * Una server action es un endpoint público, así que vuelve a exigir admin (404 si no lo es).
 */
export async function searchOrganizers(query: string): Promise<OrganizerHit[]> {
  await requireAdmin();
  const q = String(query ?? "").trim().slice(0, 80);
  const { data } = await getOrganizerRows();
  return sortOrganizers(filterOrganizers(data, q, "all"), "sales")
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      name: o.organizer_name ?? "Sin nombre",
      email: o.email ?? "",
      mp: o.mp_connected,
      suspended: !!o.suspended_at,
    }));
}
