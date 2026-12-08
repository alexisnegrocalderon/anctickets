import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

/**
 * Cliente del navegador con passkeys (Face ID / huella). Las passkeys de
 * Supabase Auth son experimentales y hay que activarlas al crear el cliente.
 * Solo se usa en el ingreso único de admin y en su página de seguridad.
 */
export function createPasskeyClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { experimental: { passkey: true } } },
  );
}
