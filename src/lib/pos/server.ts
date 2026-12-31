import type { UserAppMetadata } from "@supabase/supabase-js";
import { after } from "next/server";
import { cache } from "react";
import { getVerifiedUser } from "@/lib/auth";
import { hasPaidPlan } from "@/lib/plan-access";
import { createClient } from "@/lib/supabase/server";
import { createHandler, type Query, type Route } from "./core";
import { posEnabled, posQuery } from "./db";
import { deviceRoutes } from "./device";
import { sendInvitation } from "./invitation";
import { claudeReader } from "./menu-scan";
import { createReceipts, openFactura, type Receipts } from "./receipts";
import { findAccess, panelRoutes, readData, type Person } from "./panel";

type SessionUser = { id: string; email?: string; email_confirmed_at?: string | null; app_metadata?: UserAppMetadata } | null;

/** Solo cuenta un correo confirmado: con él se entregan los accesos a la caja de otros. */
const toPerson = (user: SessionUser): Person | null =>
  user?.email && user.email_confirmed_at ? { id: user.id, email: user.email.toLowerCase(), paid: hasPaidPlan({ ...user, email_confirmed_at: user.email_confirmed_at }) } : null;

async function identify(): Promise<Person | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return toPerson(data.user);
}

let handler: ((request: Request) => Promise<Response>) | null = null;

let kept: Receipts | null = null;
/** En las pruebas de la rama, OPENFACTURA_URL apunta a su ambiente de desarrollo: esas boletas no valen. */
const receipts = () => (kept ??= createReceipts({ query: posQuery, secret: process.env.POS_SECRET!, issuer: openFactura(process.env.OPENFACTURA_URL) }));

/** La boleta que alguien abre con el QR. Null si no existe. */
export const readReceipt = async (code: string) => (posEnabled() ? receipts().view(code) : null);

function routes(): Record<string, Route> {
  const secret = process.env.POS_SECRET!;
  const key = process.env.ANTHROPIC_API_KEY;
  const readMenu = key ? claudeReader(key) : null;
  return {
    ...deviceRoutes({ query: posQuery, secret, readMenu, receipts: receipts(), later: after }),
    ...panelRoutes({ query: posQuery, secret, identify, invite: process.env.RESEND_API_KEY ? sendInvitation : null, readMenu, receipts: receipts() }),
  };
}

/** Atiende /api/device/* (la máquina) y /api/caja/* (el panel). */
export function handlePos(request: Request): Promise<Response> {
  if (!posEnabled()) return Promise.resolve(Response.json({ error: "problem", message: "No existe" }, { status: 404 }));
  handler ??= createHandler(posQuery, routes());
  return handler(request);
}

/** Para las páginas de entradas: si la caja no responde, se muestran igual, sin ella. */
export async function fromPos<T>(work: (query: Query) => Promise<T>): Promise<T | null> {
  if (!posEnabled()) return null;
  try {
    return await work(posQuery);
  } catch (error) {
    console.error("La caja no respondió:", error instanceof Error ? error.message : "");
    return null;
  }
}

/** Acceso a la caja de quien inició sesión, una vez por petición. Null si no tiene o si la base no responde. */
export const getPosAccess = cache(async (wanted: string | null = null) => {
  if (!posEnabled()) return null;
  const person = toPerson(await getVerifiedUser());
  if (!person) return null;
  const access = await findAccess(posQuery, person, wanted);
  return access && { person, ...access };
});

export async function getPosData(wanted: string | null) {
  const access = await getPosAccess(wanted);
  return access && readData(posQuery, access.person, access, Boolean(process.env.ANTHROPIC_API_KEY));
}
