import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getClaimsUser, getOrganizerProfile, getSupabase } from "@/lib/auth";
import { serverClock } from "@/lib/tiers";
import { fromPos } from "@/lib/pos/server";
import { eventTotals, recentTotal } from "@/lib/pos/totals";
import type { HomeOrder } from "@/lib/producer-home";
import HomeView, { type HomeEventRow as EventRow, type HomeTierRow as TierRow } from "./home-view";

export const metadata: Metadata = { title: "Inicio | TIDO Tickets" };

const ORDER_FIELDS = "id, event_id, created_at, holder_name, kind, order_items(ticket_type_id, quantity, unit_base_price)";

export default async function DashboardHomePage() {
  const user = await getClaimsUser();
  if (!user) redirect("/login?next=/dashboard");

  const supabase = await getSupabase();
  const now = serverClock();

  const [profile, { data: eventsData }] = await Promise.all([
    getOrganizerProfile(user.id),
    supabase
      .from("events")
      .select("id, title, slug, event_date, venue, image_url, status, theme, accent_color")
      .eq("organizer_id", user.id)
      .order("event_date", { ascending: true })
      .returns<EventRow[]>(),
  ]);
  if (!profile?.organizer_name) redirect("/dashboard/caja"); // solo tiene acceso a la caja de otra productora
  const events = eventsData ?? [];
  const ids = events.map((e) => e.id);
  const name = profile.organizer_name;

  const barPromise = fromPos((query) => Promise.all([recentTotal(query, user.id, 7), eventTotals(query, user.id, ids)]));

  let tiers: TierRow[] = [];
  let weekOrders: HomeOrder[] = [];
  let recentOrders: HomeOrder[] = [];
  if (ids.length > 0) {
    const since = new Date(now - 14 * 86_400_000).toISOString();
    const [t, w, r] = await Promise.all([
      supabase
        .from("ticket_types")
        .select("id, event_id, name, base_price, quantity, sold_count, reserved_count, sales_start, sales_end, paused, created_at")
        .in("event_id", ids)
        .returns<TierRow[]>(),
      supabase
        .from("orders")
        .select(ORDER_FIELDS)
        .in("event_id", ids)
        .eq("status", "approved")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(2000)
        .returns<HomeOrder[]>(),
      supabase
        .from("orders")
        .select(ORDER_FIELDS)
        .in("event_id", ids)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(6)
        .returns<HomeOrder[]>(),
    ]);
    tiers = t.data ?? [];
    weekOrders = w.data ?? [];
    recentOrders = r.data ?? [];
  }

  const bar = await barPromise;

  return (
    <HomeView
      name={name}
      mpConnected={Boolean(profile?.mp_connected)}
      events={events}
      tiers={tiers}
      weekOrders={weekOrders}
      recentOrders={recentOrders}
      now={now}
      barWeek={bar?.[0] ?? 0}
      barByEvent={Object.fromEntries((bar?.[1] ?? []).map((b) => [b.eventId, b.total]))}
    />
  );
}
