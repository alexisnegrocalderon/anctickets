import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import CajaShell, { StartCaja } from "@/components/caja/shell";
import LockedFeature from "@/components/dashboard/locked-feature";
import { getVerifiedUser } from "@/lib/auth";
import { getFeatureWanted } from "@/lib/feature-interest";
import { hasPaidPlan } from "@/lib/plan-access";
import { posEnabled } from "@/lib/pos/db";
import { BUSINESS_COOKIE } from "@/lib/pos/panel";
import { getPosData } from "@/lib/pos/server";

export const metadata: Metadata = { title: "Caja | TIDO" };

export default async function CajaLayout({ children }: { children: React.ReactNode }) {
  if (!posEnabled()) notFound();
  const data = await getPosData((await cookies()).get(BUSINESS_COOKIE)?.value ?? null);
  if (data) return <CajaShell initial={data}>{children}</CajaShell>;
  if (hasPaidPlan(await getVerifiedUser())) return <StartCaja />;
  return <LockedFeature id="caja" wanted={await getFeatureWanted("caja")} />;
}
