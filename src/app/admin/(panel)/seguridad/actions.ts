"use server";

import { requireAdmin } from "@/lib/admin";
import { getSupabase } from "@/lib/auth";
import { passwordProblem } from "@/lib/admin-ingreso";

export type ClaveEstado = { ok: boolean; mensaje: string } | null;

/** Pone o cambia la clave del admin actual (la que pide el ingreso único). */
export async function definirClave(_prev: ClaveEstado, formData: FormData): Promise<ClaveEstado> {
  const admin = await requireAdmin();
  const password = String(formData.get("password") ?? "");
  const repeat = String(formData.get("repeat") ?? "");
  if (password !== repeat) return { ok: false, mensaje: "Las dos claves no coinciden." };
  const problem = passwordProblem(password, admin.email);
  if (problem) return { ok: false, mensaje: problem };

  const supabase = await getSupabase();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { ok: false, mensaje: "No se pudo guardar la clave. Cierra sesión, vuelve a entrar y prueba de nuevo." };
  }
  return { ok: true, mensaje: "Clave guardada. Ya puedes usarla en el ingreso único." };
}
