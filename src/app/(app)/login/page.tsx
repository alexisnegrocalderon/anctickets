import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";
import GoogleSignInButton from "./google-sign-in-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(safeNextPath(next));
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-sm flex-col justify-center px-4">
      <div className="lg flex flex-col items-center gap-6 rounded-[28px] px-6 py-8 text-center">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#f5f4f1]">TIDO Tickets</h1>
          <p className="mt-2 text-sm text-neutral-400">
            Inicia sesión para comprar entradas o crear tus propios eventos.
          </p>
        </div>
        {error ? (
          <p className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">
            No pudimos iniciar sesión. Intenta de nuevo; si el problema
            persiste, contacta a soporte.
          </p>
        ) : null}
        <GoogleSignInButton next={next ? safeNextPath(next) : undefined} />
      </div>
    </div>
  );
}
