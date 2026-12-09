import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button, Field, Input } from "@/components/dashboard/ui";
import Tico from "@/components/tico";
import { onboardingNext } from "@/lib/safe-redirect";
import { setOrganizerName } from "./actions";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // A dónde seguir después de poner el nombre (p. ej. el asistente de crear
  // evento cuando se viene de "Crear evento"). Solo rutas del panel.
  const next = onboardingNext((await searchParams).next);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/onboarding?next=${encodeURIComponent(next)}`)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("organizer_name")
    .eq("id", user.id)
    .single();

  if (profile?.organizer_name) redirect(next);

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-6">
      <div className="lg flex flex-col gap-8 rounded-[28px] px-6 py-8">
        <div>
          <Tico pose="saluda" width={110} priority className="mb-2" />
          <p className="font-mono text-xs font-bold uppercase tracking-[.2em] text-[var(--anc-accent)]">
            Último paso
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-[#f5f4f1] sm:text-4xl">
            ¿Cómo se llama tu productora?
          </h1>
          <p className="mt-3 text-sm leading-6 text-neutral-400">
            Este nombre queda arriba de tu panel y en la página de cada evento que
            crees, para que tu público sepa quién presenta la fecha.
          </p>
        </div>

        <form action={setOrganizerName} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <Field label="Nombre de tu productora">
            <Input
              name="organizer_name"
              required
              autoFocus
              placeholder="Ej. ANC Producciones"
            />
          </Field>
          <Button type="submit" variant="primary" className="self-start px-6 py-3">
            Continuar →
          </Button>
        </form>
      </div>
    </div>
  );
}
