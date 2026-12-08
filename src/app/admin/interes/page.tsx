import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getFeatureInterest } from "@/lib/admin-data";
import { COMING_SOON_FEATURES } from "@/lib/coming-soon";
import { fechaChile, int } from "@/lib/admin-format";
import { Card } from "@/components/dashboard/ui";
import { SectionTitle, StatTile } from "@/components/admin/parts";

export const dynamic = "force-dynamic";

/** Quién pidió que le avisemos de cada función que viene: mide la demanda antes de construir. */
export default async function AdminInterestPage() {
  await requireAdmin();
  const { data: rows, error } = await getFeatureInterest();

  return (
    <div>
      <h2 className="text-3xl uppercase leading-none text-white">Interés</h2>
      <p className="mt-1.5 text-sm text-[var(--anc-muted-text)]">
        Productoras que tocaron «Avísame» en una función que aún no sale. Úsalo para decidir qué construir primero.
      </p>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {COMING_SOON_FEATURES.map((f) => (
          <StatTile key={f.id} label={f.title} value={int(rows.filter((r) => r.feature === f.id).length)} sub="piden aviso" />
        ))}
      </div>

      {COMING_SOON_FEATURES.map((f) => {
        const list = rows.filter((r) => r.feature === f.id);
        return (
          <section key={f.id} aria-labelledby={`int-${f.id}`}>
            <SectionTitle>
              <span id={`int-${f.id}`}>{f.title}</span>
            </SectionTitle>
            <Card>
              {list.length === 0 ? (
                <p className="text-sm text-[var(--anc-muted-text)]">Nadie lo ha pedido todavía.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-white/10">
                  {list.map((r) => (
                    <li key={r.organizer_id} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm">
                      <Link href={`/admin/productoras/${r.organizer_id}`} className="min-w-0 break-words font-semibold text-white hover:underline">
                        {r.organizer_name || r.email || "Productora sin nombre"}
                        {r.organizer_name && r.email ? <span className="ml-2 font-normal text-[var(--anc-muted-text)]">{r.email}</span> : null}
                      </Link>
                      <span className="shrink-0 text-[var(--anc-muted-text)]">{fechaChile(r.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        );
      })}
    </div>
  );
}
