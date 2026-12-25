import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import LockedFeature from "@/components/dashboard/locked-feature";
import { getFeatureWanted } from "@/lib/feature-interest";
import { isLockedId, LOCKED } from "@/lib/plan-access";
import { posEnabled } from "@/lib/pos/db";

type Props = { params: Promise<{ funcion: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { funcion } = await params;
  return { title: `${isLockedId(funcion) ? LOCKED[funcion].label : "Planes"} | TIDO` };
}

export default async function LockedPage({ params }: Props) {
  const { funcion } = await params;
  if (!posEnabled() || !isLockedId(funcion)) notFound();
  // La caja sí existe: su página decide si mostrarla o ponerle candado.
  if (funcion === "caja") redirect("/dashboard/caja");
  return <LockedFeature key={funcion} id={funcion} wanted={await getFeatureWanted(LOCKED[funcion].interest)} />;
}
