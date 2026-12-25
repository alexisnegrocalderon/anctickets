"use client";

/** Estructura de la caja: pestañas, negocio que se está mirando y los datos que comparten todas sus páginas. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Tido from "@/components/tido";
import type { PosData, PosRole } from "@/lib/pos/types";
import SellHere from "./sell-here";
import { call, Dialog, Field, Form, messageOf } from "./ui";
import "./caja.css";

const TABS: { href: string; label: string; needs: PosRole }[] = [
  { href: "/dashboard/caja", label: "Ventas", needs: "viewer" },
  { href: "/dashboard/caja/carta", label: "Carta", needs: "manager" },
  { href: "/dashboard/caja/maquinas", label: "Máquinas", needs: "owner" },
  { href: "/dashboard/caja/equipo", label: "Equipo", needs: "owner" },
  { href: "/dashboard/caja/negocio", label: "Ajustes", needs: "owner" },
];
const LEVEL: Record<PosRole, number> = { viewer: 0, manager: 1, owner: 2 };

type Store = {
  data: PosData;
  /** Guarda un cambio y deja en pantalla lo que quedó en la base. */
  change: (path: string, body: object) => Promise<PosData>;
  refresh: () => Promise<PosData>;
  toast: (message: string) => void;
};
const Context = createContext<Store | null>(null);
export function useCaja() {
  const store = useContext(Context);
  if (!store) throw new Error("Falta CajaShell");
  return store;
}

export default function CajaShell({ initial, children }: { initial: PosData; children: ReactNode }) {
  const pathname = usePathname();
  const [data, setData] = useState(initial);
  const [message, toast] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const change = useCallback(async (path: string, body: object) => {
    const next = await call<PosData>(path, body);
    setData(next);
    return next;
  }, []);
  const refresh = useCallback(async () => {
    const next = await call<PosData>("data");
    setData(next);
    return next;
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => toast(null), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const tabs = TABS.filter((tab) => LEVEL[data.role] >= LEVEL[tab.needs]);
  const allowed = tabs.some((tab) => tab.href === pathname);

  return (
    <Context.Provider value={{ data, change, refresh, toast }}>
      <div className="caja">
        <div className="sticky top-0 z-30 -mx-4 mb-7 border-b border-[var(--anc-border)] bg-[var(--anc-bg)]/95 px-4 backdrop-blur md:-mx-8 md:px-8 lg:-mx-12 lg:px-12">
          <div className="flex items-center gap-3 py-1.5">
          <nav aria-label="Secciones de la caja" className="anc-tabs scrollbar-none flex min-w-0 flex-1 items-center overflow-x-auto sm:gap-1">
            {tabs.map((tab) => {
              const active = tab.href === pathname;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-12 shrink-0 items-center px-2.5 text-sm font-semibold transition-colors sm:px-3.5 ${active ? "text-white" : "text-[var(--anc-muted-text)] hover:text-white"}`}
                >
                  {tab.label}
                  {active ? <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--anc-accent)] sm:inset-x-3" /> : null}
                </Link>
              );
            })}
            {data.businesses.length > 1 ? (
              <select
                aria-label="Negocio que estás mirando"
                className="ml-auto min-h-11 max-w-[11rem] shrink-0 rounded-full px-4 text-sm font-semibold"
                value={data.business.id}
                onChange={(e) => change("switch", { id: e.target.value }).catch((error) => toast(messageOf(error)))}
              >
                {data.businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            ) : null}
          </nav>
          <SellHere />
          </div>
        </div>
        <div key={data.business.id}>
          {allowed ? children : <div className="vacio narrow"><p>Tu acceso a {data.business.name} no incluye esta página.</p></div>}
        </div>
        {pathname === "/dashboard/caja/negocio" && data.canCreate ? (
          <p className="mt-10"><button type="button" className="enlace" onClick={() => setCreating(true)}>Agregar otro negocio</button></p>
        ) : null}
        {!data.canCreate ? (
          <form action="/auth/signout" method="post" className="md:!hidden mt-12">
            <p className="muted small">Entraste como {data.email}. <button type="submit" className="enlace">Cerrar sesión</button></p>
          </form>
        ) : null}
        {creating ? (
          <Dialog title="Otro negocio" onClose={() => setCreating(false)}>
            <Form submit="Crear negocio" onSubmit={async (f) => { await change("business/new", { name: f.name }); setCreating(false); toast("Negocio creado"); }}>
              <Field label="Nombre" name="name" required maxLength={60} hint="Tendrá su propia carta, equipo y máquinas." />
            </Form>
          </Dialog>
        ) : null}
        {message ? <div className="aviso" role="status">{message}</div> : null}
      </div>
    </Context.Provider>
  );
}

/** Primera vez: la productora todavía no usa la caja. */
export function StartCaja() {
  const router = useRouter();
  return (
    <div className="caja">
      <div className="mx-auto flex max-w-md flex-col items-center py-10 text-center">
        <Tido mood="feliz" width={150} />
        <h1 className="mt-5">Suma la barra a tus eventos</h1>
        <p className="muted mb-8 mt-3">Arma tu carta, conecta tus máquinas y mira en un solo lugar lo que venden las entradas y la barra.</p>
        <div className="w-full">
          <Form submit="Preparar mi caja" onSubmit={async () => { await call("business/new", {}); router.refresh(); }}>{null}</Form>
        </div>
      </div>
    </div>
  );
}
