import { serverClock } from "@/lib/tiers";
import { requireAdmin } from "@/lib/admin";
import { getCronRow, getHealthRows, getOrganizerRows, getSalesRows } from "@/lib/admin-data";
import { buildSeries, cronStatus, evaluateHealth, isActiveOrganizer, summarizeSales } from "@/lib/admin-stats";
import { int } from "@/lib/admin-format";
import AdminHomeView from "@/components/admin/admin-home-view";

export const dynamic = "force-dynamic";

/**
 * Inicio de la administración, con las mismas reglas que el Inicio de la productora:
 * arriba lo cobrado y los accesos rápidos; lo demás en tarjetas apiladas (en el celular
 * se abre una a la vez; en escritorio quedan todas abiertas).
 */
export default async function AdminSummaryPage() {
  await requireAdmin();
  const now = serverClock();
  const [sales, orgs, health, cron] = await Promise.all([getSalesRows(), getOrganizerRows(), getHealthRows(), getCronRow()]);

  const summary = summarizeSales(sales.data, now);
  const series = buildSeries(sales.data, 30, now);
  const active = orgs.data.filter(isActiveOrganizer).length;
  const withMp = orgs.data.filter((o) => o.mp_connected).length;
  const suspended = orgs.data.filter((o) => o.suspended_at).length;

  const alerts = evaluateHealth(health.data).filter((h) => h.alerta);
  const cronState = cronStatus(cron.data, now);
  const attention = [
    ...(cronState.alerta ? [{ clave: "cron", titulo: "Tarea diaria", detalle: cronState.ranAt ? "No corre hace más de 36 horas" : "Sin registro de ejecución" }] : []),
    ...alerts.map((a) => ({ clave: a.clave, titulo: a.titulo, detalle: `${int(a.cantidad)} ${a.cantidad === 1 ? "caso" : "casos"}` })),
  ];
  const loadError = sales.error ?? orgs.error ?? health.error;

  return (
    <AdminHomeView
      now={now}
      summary={summary}
      series={series}
      orgs={{ total: orgs.data.length, active, withMp, suspended }}
      attention={attention}
      loadError={loadError}
    />
  );
}
