/**
 * /compra/{id}?t={firma} — la compra de quien pagó SIN cuenta. Es el "Mis
 * entradas" de esa persona: se llega con el enlace firmado que Mercado Pago
 * devuelve al pagar (y que queda en la ventana abierta). Sin firma válida, 404.
 * No se indexa y no se guarda en cachés compartidas.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Tico from "@/components/tico";
import { Badge, Card } from "@/components/dashboard/ui";
import type { OrderStatus, TicketStatus } from "@/lib/database.types";
import { verifyOrderLink } from "@/lib/order-link";
import { readAttendeesForOrders } from "@/lib/attendees";
import { attendeeKey } from "@/lib/identity";
import { createAdminClient } from "@/lib/supabase/admin";
import OrderPoller from "../../mis-entradas/order-poller";
import GuestResendButton from "../resend-button";
import LiquidWallpaper from "@/components/liquid/liquid-wallpaper";

export const metadata: Metadata = {
  title: "Tu compra — ANC Tickets",
  robots: { index: false, follow: false },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OrderRow {
  id: string;
  status: OrderStatus;
  buyer_email: string;
  total_amount: number;
  holder_name: string | null;
  events: { title: string; slug: string; event_date: string; venue: string | null } | null;
  tickets: {
    id: string;
    qr_code: string;
    status: TicketStatus;
    holder_name: string | null;
    seq: number;
    ticket_type_id: string;
    ticket_types: { name: string } | null;
  }[];
}

const SELECT =
  "id, status, buyer_email, total_amount, holder_name, events(title, slug, event_date, venue), tickets(id, qr_code, status, holder_name, seq, ticket_type_id, ticket_types(name))";

export default async function CompraPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ orderId }, { t }] = await Promise.all([params, searchParams]);
  if (!UUID_RE.test(orderId) || !verifyOrderLink(orderId, t)) notFound();

  const { data: order } = await createAdminClient().from("orders").select(SELECT).eq("id", orderId).maybeSingle<OrderRow>();
  if (!order) notFound();

  const event = order.events;
  const tickets = [...order.tickets].sort((a, b) => a.seq - b.seq);
  // Quién usa cada entrada y con qué documento debe presentarse en la puerta.
  const attendees = await readAttendeesForOrders(createAdminClient(), [order.id]);
  const showTickets = order.status === "approved" || order.status === "refunded" || order.status === "charged_back";

  return (
    <div className="anc-panel anc-liquid flex flex-1 flex-col bg-[var(--anc-bg)] text-[var(--anc-text)]">
      <LiquidWallpaper />
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
      <div className="flex items-end gap-3">
        <Tico pose={order.status === "approved" ? "celebra" : "idle"} width={104} motion={order.status === "approved" ? "pop" : "bob"} className="shrink-0" />
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold uppercase tracking-[.2em] text-[var(--anc-accent)]">Tu compra</p>
          <h1 className="mt-1 text-4xl font-black tracking-tight sm:text-5xl">
            {order.status === "approved" ? "¡Listo!" : order.status === "pending" ? "Confirmando…" : "Tu compra"}
          </h1>
        </div>
      </div>

      {order.status === "pending" ? <div className="mt-4"><OrderPoller /></div> : null}

      <Card className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{event?.title ?? "Evento"}</h2>
            {event ? (
              <p className="text-sm text-neutral-400">
                {new Date(event.event_date).toLocaleString("es-CL", { dateStyle: "full", timeStyle: "short", timeZone: "America/Santiago" })}
                {event.venue ? ` · ${event.venue}` : ""}
              </p>
            ) : null}
          </div>
          <StatusBadge status={order.status} />
        </div>

        {order.status === "pending" ? (
          <p className="mt-4 rounded-lg bg-white/5 px-4 py-3 text-sm text-neutral-300">
            Confirmando pago… Apenas Mercado Pago lo confirme verás tus entradas aquí y te las enviaremos a {order.buyer_email}.
          </p>
        ) : null}

        {order.status === "refunded" || order.status === "charged_back" ? (
          <p className="mt-4 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">
            Esta compra fue {order.status === "refunded" ? "reembolsada" : "revertida"}, por eso las entradas ya no son válidas.
          </p>
        ) : null}

        {order.status === "rejected" || order.status === "cancelled" || order.status === "expired" ? (
          <p className="mt-4 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">
            El pago no se completó y no se cobró nada.{" "}
            {event ? (
              <Link href={`/${event.slug}`} className="underline">
                Volver al evento
              </Link>
            ) : null}
          </p>
        ) : null}

        {showTickets ? (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {tickets.map((ticket) => (
              <div key={ticket.id} className="rounded-xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4 text-center">
                <p className="text-sm font-semibold text-[var(--anc-accent-light)]">{ticket.ticket_types?.name}</p>
                {(() => {
                  const who = attendees.get(attendeeKey(order.id, ticket.ticket_type_id, ticket.seq));
                  return (
                    <>
                      {who?.name || ticket.holder_name ? <p className="text-xs text-neutral-400">{who?.name ?? ticket.holder_name}</p> : null}
                      {who ? <p className="font-mono text-xs font-bold text-neutral-300">{who.document}</p> : null}
                    </>
                  );
                })()}
                <div className="mx-auto mt-3 w-fit rounded-lg bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/qr/${ticket.qr_code}`} alt={`Código QR de la entrada ${ticket.ticket_types?.name ?? ""}`} width={180} height={180} />
                </div>
                <p
                  className={`mt-3 text-xs font-semibold uppercase ${
                    ticket.status === "valid" ? "text-emerald-400" : ticket.status === "used" ? "text-neutral-500" : "text-red-400"
                  }`}
                >
                  {ticket.status === "valid" ? "Válida" : ticket.status === "used" ? "Ya utilizada" : "Anulada"}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {order.status === "approved" ? (
          <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4">
            <p className="text-sm text-neutral-300">
              En la puerta, cada persona debe llevar su carné o pasaporte: el documento que aparece en su entrada.
            </p>
            <p className="text-sm text-neutral-300">
              También las enviamos a <strong className="text-white">{order.buyer_email}</strong>. Si ese correo está mal escrito, guarda
              esta página: es tu respaldo para ver y mostrar tus entradas.
            </p>
            <GuestResendButton orderId={order.id} token={t!} />
          </div>
        ) : null}
      </Card>

      <p className="mt-6 text-sm leading-6 text-neutral-400">
        <strong className="text-neutral-200">Guarda este enlace.</strong> Es tu acceso a estas entradas sin necesidad de cuenta. Si prefieres verlas
        siempre en un solo lugar, entra con Google usando el mismo correo y aparecerán en{" "}
        <Link href="/login?next=%2Fmis-entradas" className="text-[var(--anc-accent-light)] underline">
          Mis entradas
        </Link>
        .
      </p>
    </main>
    </div>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  switch (status) {
    case "approved":
      return <Badge tone="success">Confirmada</Badge>;
    case "pending":
      return <Badge>Confirmando pago…</Badge>;
    case "refunded":
      return <Badge tone="danger">Reembolsada</Badge>;
    case "charged_back":
      return <Badge tone="danger">Revertida</Badge>;
    case "expired":
      return <Badge tone="danger">Expirada</Badge>;
    default:
      return <Badge tone="danger">No completada</Badge>;
  }
}
