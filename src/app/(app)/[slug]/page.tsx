import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Event, Profile, TicketType } from "@/lib/database.types";
import EventPublicView from "@/components/event-public-view";
import { eventPalette } from "@/lib/flyer-palette";
import { serverClock } from "@/lib/tiers";
import { readSuspendedAt } from "@/lib/suspension";
import { readCheckoutMode } from "@/lib/checkout-mode";
import JsonLd from "@/components/json-ld";
import { breadcrumbJsonLd, eventJsonLd } from "@/lib/seo";

async function getEvent(slug: string) {
  const supabase = await createClient();
  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .single<Event>();
  return event;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return {};

  const description =
    event.description?.slice(0, 160) ??
    `${new Date(event.event_date).toLocaleDateString("es-CL", { dateStyle: "long" })}${
      event.venue ? ` · ${event.venue}` : ""
    } — entradas con TIDO Tickets.`;

  return {
    title: `${event.title} | TIDO Tickets`,
    description,
    alternates: { canonical: `/${event.slug}` },
    openGraph: {
      title: event.title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: event.title,
      description,
    },
  };
}

export default async function EventPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const event = await getEvent(slug);
  if (!event) notFound();

  const { data: ticketTypes } = await supabase
    .from("ticket_types")
    .select("*")
    .eq("event_id", event.id)
    .order("base_price", { ascending: true })
    .returns<TicketType[]>();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();
  const { data: organizerProfile } = await admin
    .from("profiles")
    .select("organizer_name")
    .eq("id", event.organizer_id)
    .single<Pick<Profile, "organizer_name">>();

  // Productora suspendida por TIDO: la página se ve, pero no se puede comprar.
  const salesSuspended = !!(await readSuspendedAt(admin, event.organizer_id));

  // Compra directa (sin cuenta) si la productora la activó; si no se puede leer, "con cuenta".
  const guestCheckout = (await readCheckoutMode(admin, event.organizer_id)) === "guest";

  const eventLd = event.status === "published"
    ? eventJsonLd(event, ticketTypes ?? [], organizerProfile?.organizer_name ?? null, salesSuspended)
    : null;

  return (
    <>
      {eventLd ? (
        <JsonLd
          data={[
            eventLd,
            breadcrumbJsonLd([
              { name: "Inicio", path: "/" },
              { name: "Eventos", path: "/eventos" },
              { name: event.title, path: `/${event.slug}` },
            ]),
          ]}
        />
      ) : null}
    <EventPublicView
      event={event}
      palette={await eventPalette(event)}
      ticketTypes={ticketTypes}
      isLoggedIn={!!user}
      organizerName={organizerProfile?.organizer_name ?? null}
      serverNow={serverClock()}
      salesSuspended={salesSuspended}
      guestCheckout={guestCheckout}
    />
    </>
  );
}
