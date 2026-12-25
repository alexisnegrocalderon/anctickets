import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin";
import { getOrganizerProfile, getVerifiedUser } from "@/lib/auth";
import { getOwnSuspendedAt, SUSPENDED_ACCOUNT_MESSAGE } from "@/lib/suspension";
import { hasPaidPlan } from "@/lib/plan-access";
import { posEnabled } from "@/lib/pos/db";
import { getPosAccess } from "@/lib/pos/server";
import DashboardNav from "@/components/dashboard/dashboard-nav";
import ProducerHeading from "@/components/dashboard/producer-heading";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";
import "../panel-theme.css";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Verificación fuerte del usuario (servidor de Auth); la página reutiliza
  // este mismo resultado dentro de la petición.
  const user = await getVerifiedUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const profile = await getOrganizerProfile(user.id);

  // Sin nombre de productora solo entra quien tiene acceso a la caja de otra.
  const guest = !profile?.organizer_name;
  const access = guest || !hasPaidPlan(user) ? await getPosAccess().catch(() => null) : null;
  if (guest && !access) {
    redirect("/onboarding");
  }
  const caja = guest ? "only" : !posEnabled() ? "no" : hasPaidPlan(user) || access ? "yes" : "locked";

  const [suspendedAt, admin] = await Promise.all([getOwnSuspendedAt(user.id), getAdminUser()]);

  return (
    <div className="anc-panel anc-liquid tido-work min-h-dvh bg-[var(--anc-bg)] text-[var(--anc-text)] md:flex">
      <LiquidWallpaper />
      <div className="anc-progress" aria-hidden="true" />
      <DashboardNav isAdmin={!!admin} caja={caja} />
      <main className="min-w-0 flex-1 px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] md:px-8 md:pb-12 md:pt-10 lg:px-12">
        <div className="mx-auto w-full max-w-6xl">
          <div className="mb-6 empty:hidden">
            {profile?.organizer_name ? <ProducerHeading name={profile.organizer_name} /> : null}
            {suspendedAt ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200"
              >
                {SUSPENDED_ACCOUNT_MESSAGE}
              </p>
            ) : null}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
