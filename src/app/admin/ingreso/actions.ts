"use server";

import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabase, getVerifiedUser } from "@/lib/auth";
import { isAdminEmail, isAdminUser } from "@/lib/admin-core";
import { OK_COOKIE, OK_TTL_MS, PW_COOKIE, PW_TTL_MS, passkeyUsedRecently, signPass, verifyPass } from "@/lib/admin-ingreso";
import { createPasskeyAdminClient } from "@/lib/supabase/admin";

/**
 * Ingreso único de admin: clave (paso 1) + Face ID (paso 2).
 * Nada de esto revela si un correo es admin: todos los fallos del paso 1 dicen lo mismo.
 */

const GENERIC = "Correo o clave incorrectos.";
const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
};

export type PasoClave = { ok: true } | { ok: false; error: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Paso 1: comprueba correo + clave SIN abrir sesión. Deja un pase "pw" de 5 min. */
export async function verificarClave(_prev: PasoClave | null, formData: FormData): Promise<PasoClave> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password || password.length > 200) return { ok: false, error: GENERIC };

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return { ok: false, error: "El ingreso no está disponible ahora." };

  // Un correo que no es admin ni siquiera llega a Supabase; se frena igual para no delatar nada.
  if (!isAdminEmail(email)) {
    await sleep(500);
    return { ok: false, error: GENERIC };
  }

  // Cliente sin cookies ni persistencia: la clave sola nunca deja una sesión en el navegador.
  const stateless = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await stateless.auth.signInWithPassword({ email, password });
  if (error || !data.user || !isAdminUser(data.user)) {
    await sleep(500);
    return { ok: false, error: GENERIC };
  }
  await stateless.auth.signOut({ scope: "local" }).catch(() => {});

  const store = await cookies();
  store.set(PW_COOKIE, await signPass(secret, "pw", data.user.id, PW_TTL_MS), { ...cookieBase, maxAge: PW_TTL_MS / 1000 });
  return { ok: true };
}

export type PasoFace = { ok: true } | { ok: false; error: string };

/**
 * Paso 2: el navegador ya hizo el Face ID (sesión por passkey). Aquí se comprueba
 * que la clave se verificó para ESTE mismo usuario y que la passkey se usó hace segundos.
 * Solo entonces se entrega el pase "ok" que abre el panel. Cualquier duda cierra la sesión.
 */
export async function completarIngreso(): Promise<PasoFace> {
  const fail = async (error: string): Promise<PasoFace> => {
    const supabase = await getSupabase();
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    const store = await cookies();
    store.delete(PW_COOKIE);
    return { ok: false, error };
  };

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const user = await getVerifiedUser();
  if (!secret || !user || !isAdminUser(user)) return fail("No se pudo completar el ingreso.");

  const store = await cookies();
  if (!(await verifyPass(secret, store.get(PW_COOKIE)?.value, "pw", user.id))) {
    return fail("Se venció el paso de la clave. Empieza de nuevo.");
  }

  const { data, error } = await createPasskeyAdminClient().auth.admin.passkey.listPasskeys({ userId: user.id });
  if (error || !passkeyUsedRecently(data)) return fail("No se pudo confirmar el Face ID. Empieza de nuevo.");

  store.delete(PW_COOKIE);
  store.set(OK_COOKIE, await signPass(secret, "ok", user.id, OK_TTL_MS), { ...cookieBase, maxAge: OK_TTL_MS / 1000 });
  return { ok: true };
}

/** Cierra el ingreso único (borra el pase y la sesión). */
export async function cerrarIngresoUnico(): Promise<void> {
  const supabase = await getSupabase();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  const store = await cookies();
  store.delete(OK_COOKIE);
  store.delete(PW_COOKIE);
}
