import { serverClock } from "@/lib/tiers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getDeletePreview, getOrganizerDetail } from "@/lib/admin-data";
import { buildBlockers } from "@/lib/admin-delete";
import { aggregateByEvent, aggregateOrders } from "@/lib/admin-stats";
import { clp, fechaChile, fechaHoraChile, haceCuanto, int } from "@/lib/admin-format";
import { Badge } from "@/components/dashboard/ui";
import { EventStatusBadge, SectionTitle, StatTile, TierReadCard } from "@/components/admin/parts";
import SuspendControl from "@/components/admin/suspend-control";
import HomeStack, { type HomeStackItem } from "@/components/dashboard/home-stack";
import DeleteControl from "@/components/admin/delete-control";

export const dynamic = "force-dynamic";

const MP_WARN_DAYS = 30;

export default async function AdminOrganizerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [d, deletion] = await Promise.all([getOrganizerDetail(id), getDeletePreview(id)]);
  if (!d) notFound();

  const now = serverClock();
  const { profile, summary, mp } = d;
  const blockers =
    deletion.state === "ok"
      ? (() => {
          const list = buildBlockers(deletion.preview);
          return list.length === 0 && !deletion.preview.puede_borrar
            ? [{ key: "no_existe" as const, message: "No se puede borrar en este momento." }]
            : list;
        })()
      : [];
  const name = profile.organizer_name ?? "Sin nombre";
  const totals = aggregateOrders(d.orders);
  const byEvent = aggregateByEvent(d.orders);
  const issued = [...d.tickets.values()].reduce((s, t) => s + t.issued, 0);
  const used = [...d.tickets.values()].reduce((s, t) => s + t.used, 0);

  const expiresTs = mp.expiresAt ? new Date(mp.expiresAt).getTime() : null;
  const mpExpired = expiresTs !== null && expiresTs < now;
  const mpSoon = expiresTs !== null && !mpExpired && expiresTs < now + MP_WARN_DAYS * 86_400_000;
  const mpDaysLeft = expiresTs !== null ? Math.ceil((expiresTs - now) / 86_400_000) : null;

  const cuentaBody = (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl bg-[var(--anc-fill)] p-4">
        <h3 className="text-xl uppercase text-white">Mercado Pago</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge tone={profile.mp_connected ? "success" : "neutral"}>{profile.mp_connected ? "Conectada" : "Sin conectar"}</Badge>
          {mpExpired ? <Badge tone="danger">Autorización vencida</Badge> : null}
          {mpSoon ? <Badge tone="danger">Vence pronto</Badge> : null}
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-[var(--anc-muted-text)]">Cuenta MP</dt>
          <dd className="break-all text-white">{mp.mpUserId ?? "—"}</dd>
          <dt className="text-[var(--anc-muted-text)]">Vigencia</dt>
          <dd className="text-white">
            {mp.expiresAt ? (
              <>
                hasta el {fechaChile(mp.expiresAt)}
                {mpDaysLeft !== null ? (
                  <span className="text-neutral-400">
                    {" "}
                    ({mpDaysLeft >= 0 ? `quedan ${mpDaysLeft} d` : `venció hace ${Math.abs(mpDaysLeft)} d`})
                  </span>
                ) : null}
              </>
            ) : mp.linked ? (
              "sin fecha de vencimiento"
            ) : (
              "—"
            )}
          </dd>
        </dl>
      </div>
      <div className="rounded-2xl bg-[var(--anc-fill)] p-4">
        <h3 className="text-xl uppercase text-white">Datos</h3>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-[var(--anc-muted-text)]">Nombre de cuenta</dt>
          <dd className="break-words text-white">{profile.full_name ?? "—"}</dd>
          <dt className="text-[var(--anc-muted-text)]">Alta</dt>
          <dd className="text-white">{fechaChile(profile.created_at)}</dd>
          <dt className="text-[var(--anc-muted-text)]">Último acceso</dt>
          <dd className="text-white">{d.lastSignIn ? `${fechaHoraChile(d.lastSignIn)} (${haceCuanto(d.lastSignIn, now)})` : "—"}</dd>
          <dt className="text-[var(--anc-muted-text)]">Embajadores</dt>
          <dd className="text-white">{int(d.ambassadorCount)}</dd>
          <dt className="text-[var(--anc-muted-text)]">Códigos de descuento</dt>
          <dd className="text-white">{int(d.discountCodeCount)}</dd>
          <dt className="text-[var(--anc-muted-text)]">Staff de puerta</dt>
          <dd className="text-white">{int(d.staffCount)}</dd>
        </dl>
      </div>
    </div>
  );
  const eventosBody =
    d.events.length === 0 ? (
      <p className="rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-5 text-sm text-[var(--anc-muted-text)]">
        Esta productora aún no crea eventos.
      </p>
    ) : (
      <ul className="grid gap-3 lg:grid-cols-2">
        {d.events.map((ev) => {
          const t = byEvent.get(ev.id);
          const tk = d.tickets.get(ev.id);
          return (
            <li key={ev.id} className="min-w-0 rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-lg font-semibold text-white">{ev.title}</p>
                  <p className="text-sm text-[var(--anc-muted-text)]">{fechaHoraChile(ev.event_date)}</p>
                </div>
                <EventStatusBadge status={ev.status} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[.14em] text-[var(--anc-muted-text)]">Ventas</dt>
                  <dd className="font-semibold text-white">{clp(t?.ventaBase ?? 0)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[.14em] text-[var(--anc-muted-text)]">Comisión</dt>
                  <dd className="font-semibold text-white">{clp(t?.comisionAnc ?? 0)}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[.14em] text-[var(--anc-muted-text)]">Ingresos</dt>
                  <dd className="font-semibold text-white">
                    {int(tk?.used ?? 0)}/{int(tk?.issued ?? 0)}
                  </dd>
                </div>
              </dl>
              {ev.tiers.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {ev.tiers
                    .slice()
                    .sort((a, b) => a.created_at.localeCompare(b.created_at))
                    .map((tier) => (
                      <TierReadCard key={tier.id} tier={tier} now={now} compact />
                    ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-neutral-400">Sin tandas.</p>
              )}
              <Link
                href={`/admin/eventos/${ev.id}`}
                className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--anc-accent-light)] hover:underline"
              >
                Ver como la productora (solo lectura) →
              </Link>
            </li>
          );
        })}
      </ul>
    );
  const auditBody =
    d.audit.length === 0 ? (
      <p className="text-sm text-[var(--anc-muted-text)]">Sin cambios de estado registrados.</p>
    ) : (
      <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] px-4">
        {d.audit.map((a) => {
          const reason = (a.detail as { reason?: string; previous_reason?: string | null }).reason;
          return (
            <li key={a.id} className="py-3 text-sm">
              <p className="text-white">
                {a.action === "organizer.suspend" ? "Suspendida" : a.action === "organizer.reactivate" ? "Reactivada" : a.action}
                <span className="text-[var(--anc-muted-text)]"> · {fechaHoraChile(a.created_at)}</span>
              </p>
              <p className="break-all text-xs text-[var(--anc-muted-text)]">por {a.admin_email}</p>
              {reason ? <p className="mt-0.5 break-words text-neutral-300">Motivo: {reason}</p> : null}
            </li>
          );
        })}
      </ul>
    );
  const mpSummary = !profile.mp_connected ? "Sin conectar" : mpExpired ? "Vencida" : mpSoon ? "Vence pronto" : "Conectada";
  const published = d.events.filter((e) => e.status === "published").length;
  const sections: HomeStackItem[] = [
    { id: "eventos", title: "Eventos", summary: `${int(d.events.length)} · ${int(published)} publicados`, icon: <Glyph d="m12 4 2.3 4.9 5.2.6-3.9 3.6 1.1 5.2L12 15.6l-4.7 2.7 1.1-5.2-3.9-3.6 5.2-.6Z" />, content: eventosBody },
    { id: "cuenta", title: "Cuenta y Mercado Pago", summary: mpSummary, icon: <Glyph d="M4 7h16v10H4zM4 11h16" />, content: cuentaBody },
    {
      id: "auditoria",
      title: "Auditoría",
      summary: d.audit.length === 0 ? "Sin cambios" : `${int(d.audit.length)} ${d.audit.length === 1 ? "cambio" : "cambios"}`,
      icon: <Glyph d="M6 6h12M6 12h12M6 18h8" />,
      content: auditBody,
    },
  ];

  return (
    <div>
      <Link href="/admin/productoras" className="lg inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-[var(--anc-muted-text)] hover:text-white">
        ← Productoras
      </Link>

      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[clamp(1.9rem,7vw,2.75rem)] uppercase leading-none text-white [overflow-wrap:anywhere]">{name}</h2>
          <p className="mt-1.5 break-all text-sm text-[var(--anc-muted-text)]">{profile.email ?? "Sin correo"}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge tone={profile.mp_connected ? "success" : "neutral"}>{profile.mp_connected ? "MP conectada" : "Sin MP"}</Badge>
            {profile.suspended_at ? <Badge tone="danger">Suspendida</Badge> : <Badge tone="success">Activa</Badge>}
          </div>
        </div>
        <SuspendControl organizerId={profile.id} organizerName={name} suspended={!!profile.suspended_at} />
      </div>

      {profile.suspended_at ? (
        <section role="status" className="mt-5 rounded-2xl border border-red-500/40 bg-red-500/10 p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-red-300">Suspendida</p>
          <p className="mt-1 text-sm text-white">
            Desde el {fechaHoraChile(profile.suspended_at)} ({haceCuanto(profile.suspended_at, now)}).
          </p>
          <p className="mt-1 break-words text-sm text-red-100/90">
            <span className="font-semibold">Motivo:</span> {profile.suspended_reason ?? "Sin motivo registrado"}
          </p>
        </section>
      ) : null}

      <SectionTitle>Ventas</SectionTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Ventas (recibe ella)" value={clp(summary?.venta_base ?? totals.ventaBase)} sub={totals.ventas === 1 ? "1 venta pagada" : `${int(totals.ventas)} ventas pagadas`} />
        <StatTile label="Comisión ANC" value={clp(summary?.comision_anc ?? totals.comisionAnc)} sub={`Cargo de servicio ${clp(totals.cargoServicio)}`} />
        <StatTile label="Entradas emitidas" value={int(summary?.entradas_emitidas ?? issued)} sub={`${int(summary?.entradas_ingresadas ?? used)} ingresaron`} />
        <StatTile label="Cortesías" value={int(totals.cortesias)} sub={`Descuentos dados ${clp(totals.descuentos)}`} />
      </div>

      <div className="mt-4">
        <HomeStack items={sections} initial="eventos" desktopOpen />
      </div>

      <section aria-labelledby="zona-peligro" className="mt-10 rounded-2xl border border-red-500/30 bg-red-500/[.04] p-4">
        <h3 id="zona-peligro" className="text-xl uppercase text-red-300">
          Zona de peligro
        </h3>
        <p className="mt-1 text-sm text-neutral-300">
          Eliminar borra la productora y su cuenta de acceso, con sus eventos, tandas, códigos, embajadores, staff y conexión de
          Mercado Pago. No se puede deshacer.
        </p>
        {deletion.state === "unavailable" ? (
          <>
            <button
              type="button"
              disabled
              className="mt-4 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full border border-red-500/30 px-5 text-sm font-semibold text-red-300 opacity-50 sm:w-auto"
            >
              Eliminar productora
            </button>
            <p role="status" className="mt-2 text-sm text-neutral-400">
              {deletion.migration ? "No disponible hasta aplicar la actualización." : "No disponible por ahora: no se pudo comprobar si se puede borrar."}
            </p>
          </>
        ) : blockers.length > 0 ? (
          <>
            <button
              type="button"
              disabled
              className="mt-4 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full border border-red-500/30 px-5 text-sm font-semibold text-red-300 opacity-50 sm:w-auto"
            >
              Eliminar productora
            </button>
            <ul className="mt-3 flex flex-col gap-2" aria-label="Por qué no se puede borrar">
              {blockers.map((b) => (
                <li key={b.key} className="break-words rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm text-neutral-200">
                  {b.message}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="mt-4">
            <DeleteControl
              organizerId={profile.id}
              organizerName={profile.organizer_name}
              organizerEmail={profile.email}
              maskedEmail={deletion.preview.correo_enmascarado}
              summary={{
                eventos: deletion.preview.conteos.eventos ?? 0,
                tandas: deletion.preview.conteos.tandas ?? 0,
                codigos: deletion.preview.conteos.codigos ?? 0,
                embajadores: deletion.preview.conteos.embajadores ?? 0,
                staff: deletion.preview.conteos.staff ?? 0,
                ordenes: deletion.preview.conteos.ordenes_vencidas ?? 0,
                tieneMp: deletion.preview.conteos.tiene_mp ?? false,
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
