"use client";

/**
 * TIDO panel: navegación adaptativa.
 *  - Celular (<768px): barra inferior flotante con 4 pestañas y el escáner al centro.
 *  - Tablet (768px): barra lateral colapsada en riel de íconos, expandible.
 *  - Escritorio (>=1024px): barra lateral abierta, colapsable.
 */
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { TidoMark } from "@/components/tido-logo";
import { useState, type ComponentType } from "react";
import { LockIcon } from "@/components/dashboard/lock-icon";
import AdminSearch from "@/components/admin/admin-search";
import "./nav-feedback.css";

type IconProps = { className?: string };

type NavItem = { label: string; href: string; icon: ComponentType<IconProps>; match: (path: string) => boolean; action?: "search"; locked?: boolean };

const HOME: NavItem = { label: "Inicio", href: "/dashboard", icon: HomeIcon, match: (path) => path === "/dashboard" };
const EVENTS: NavItem = {
  label: "Eventos",
  href: "/dashboard/events",
  icon: TicketIcon,
  match: (path) => path.startsWith("/dashboard/events") && !path.startsWith("/dashboard/events/new"),
};
const NEW: NavItem = {
  label: "Nuevo evento",
  href: "/dashboard/events/new",
  icon: PlusIcon,
  match: (path) => path.startsWith("/dashboard/events/new"),
};
const TICKETS: NavItem = {
  label: "Entradas",
  href: "/dashboard/entradas",
  icon: QrIcon,
  match: (path) => path.startsWith("/dashboard/entradas"),
};
const SCAN: NavItem = { label: "Escáner", href: "/dashboard/entradas?tab=escaner", icon: ScanIcon, match: () => false };
const CAJA: NavItem = {
  label: "Caja",
  href: "/dashboard/caja",
  icon: RegisterIcon,
  match: (path) => path.startsWith("/dashboard/caja"),
};
const ACCOUNT: NavItem = {
  label: "Cuenta",
  href: "/dashboard/account",
  icon: UserIcon,
  match: (path) => path.startsWith("/dashboard/account"),
};

/** Celular: 4 pestañas y el escáner al centro (botón redondo). */
const BOTTOM: (NavItem | "fab")[] = [HOME, EVENTS, "fab", TICKETS, ACCOUNT];
/** Tablet y escritorio: todos los destinos. */
const SIDE: NavItem[] = [HOME, EVENTS, NEW, TICKETS, SCAN, ACCOUNT];

/** Con la caja, las entradas quedan a un toque del escáner (la misma página) y la caja toma su pestaña. */
const BOTTOM_CAJA: (NavItem | "fab")[] = [HOME, EVENTS, "fab", CAJA, ACCOUNT];
const SIDE_CAJA: NavItem[] = [HOME, EVENTS, NEW, TICKETS, SCAN, CAJA, ACCOUNT];

/** Lo de los planes pagados, con candado: se puede abrir para ver qué es, no para usarlo. */
const lockedItem = (label: string, id: string, icon: NavItem["icon"]): NavItem => ({
  label,
  href: `/dashboard/planes/${id}`,
  icon,
  match: (path) => path === `/dashboard/planes/${id}`,
  locked: true,
});
const CAJA_LOCKED: NavItem = { ...CAJA, locked: true };
const COMING = [lockedItem("Guardarropía", "guardarropia", HangerIcon), lockedItem("Cocina", "cocina", PotIcon)];
const BOTTOMS = { no: BOTTOM, yes: BOTTOM_CAJA, only: [], locked: [HOME, EVENTS, "fab", CAJA_LOCKED, ACCOUNT] } satisfies Record<string, (NavItem | "fab")[]>;
const SIDES: Record<keyof typeof BOTTOMS, NavItem[]> = {
  no: SIDE,
  yes: [...SIDE_CAJA.slice(0, -1), ...COMING, ACCOUNT],
  only: [CAJA],
  locked: [HOME, EVENTS, NEW, TICKETS, SCAN, CAJA_LOCKED, lockedItem("Máquinas", "maquinas", MachineIcon), ...COMING, ACCOUNT],
};

/* ---------- Administración: mismas reglas, otros destinos ---------- */
const ADMIN_HOME: NavItem = { label: "Inicio", href: "/admin", icon: HomeIcon, match: (path) => path === "/admin" };
const ADMIN_ORGS: NavItem = {
  label: "Productoras",
  href: "/admin/productoras",
  icon: BuildingIcon,
  match: (path) => path.startsWith("/admin/productoras") || path.startsWith("/admin/eventos"),
};
const ADMIN_SEARCH: NavItem = { label: "Buscar", href: "/admin/productoras", icon: SearchIcon, match: () => false, action: "search" };
const ADMIN_INTEREST: NavItem = { label: "Interés", href: "/admin/interes", icon: HeartIcon, match: (path) => path.startsWith("/admin/interes") };
const ADMIN_HEALTH: NavItem = { label: "Salud", href: "/admin/salud", icon: PulseIcon, match: (path) => path.startsWith("/admin/salud") };
const ADMIN_SECURITY: NavItem = { label: "Seguridad", href: "/admin/seguridad", icon: ShieldIcon, match: (path) => path.startsWith("/admin/seguridad") };
/** Los dos saltos entre paneles viven abajo del menú, junto a Colapsar y Cerrar sesión. */
const ADMIN_PANEL: NavItem = { label: "Mi panel", href: "/dashboard", icon: UserIcon, match: () => false };
const GO_ADMIN: NavItem = { label: "Panel de administrador", href: "/ingreso", icon: ShieldIcon, match: () => false };

const AREAS = {
  producer: { label: "Panel del productor", bottom: BOTTOM, side: SIDE, footer: null, fab: { item: SCAN, label: "Abrir escáner", icon: ScanIcon } },
  admin: {
    label: "Administración",
    bottom: [ADMIN_HOME, ADMIN_ORGS, "fab", ADMIN_INTEREST, ADMIN_HEALTH] as (NavItem | "fab")[],
    side: [ADMIN_HOME, ADMIN_ORGS, ADMIN_SEARCH, ADMIN_INTEREST, ADMIN_HEALTH, ADMIN_SECURITY],
    footer: ADMIN_PANEL,
    fab: { item: ADMIN_SEARCH, label: "Buscar productora", icon: SearchIcon },
  },
} as const;

/** caja "yes": la productora también usa la caja. "locked": no tiene plan y la ve con candado. "only": a esta persona le dieron acceso a la caja de otra y no tiene eventos. */
export default function DashboardNav({ area = "producer", isAdmin = false, caja = "no" }: { area?: keyof typeof AREAS; isAdmin?: boolean; caja?: keyof typeof BOTTOMS }) {
  const pathname = usePathname();
  // auto: riel en tablet, abierta en escritorio. "open"/"closed": el usuario decidió.
  const [mode, setMode] = useState<"auto" | "open" | "closed">("auto");
  const [searchOpen, setSearchOpen] = useState(false);
  const base = AREAS[area];
  const config = caja === "no" ? base : { ...base, bottom: BOTTOMS[caja] as (NavItem | "fab")[], side: SIDES[caja] };
  const footerLink: NavItem | null = area === "producer" ? (isAdmin ? GO_ADMIN : null) : config.footer;
  const Fab = config.fab.icon;

  return (
    <>
      {/* Barra inferior (celular) */}
      {config.bottom.length > 0 ? <nav
        aria-label={config.label}
        className="anc-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-[var(--anc-border)] bg-[var(--anc-bg)]/92 backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5 items-center">
          {config.bottom.map((item) => {
            if (item === "fab") {
              return (
                <li key="fab" className="flex justify-center">
                  {config.fab.item.action === "search" ? (
                    <button type="button" onClick={() => setSearchOpen(true)} aria-label={config.fab.label} className="anc-nav-item group block">
                      <span className="anc-fab anc-on-dark anc-nav-press flex h-14 w-14 items-center justify-center rounded-full bg-[var(--anc-btn)] text-white">
                        <Fab className="h-7 w-7" />
                      </span>
                    </button>
                  ) : (
                    <Link href={config.fab.item.href} aria-label={config.fab.label} className="anc-nav-item group block">
                      <span className="anc-fab anc-on-dark anc-nav-press flex h-14 w-14 items-center justify-center rounded-full bg-[var(--anc-btn)] text-white">
                        <Fab className="h-7 w-7" />
                      </span>
                    </Link>
                  )}
                </li>
              );
            }
            const { label, href, icon: Icon, match, locked } = item;
            const active = match(pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="anc-nav-item group block"
                >
                  <NavItemBody label={label} icon={Icon} active={active} variant="bottom" locked={locked} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav> : null}

      {/* Barra lateral (tablet y escritorio) */}
      <aside
        className="anc-side sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[var(--anc-border)] bg-[var(--anc-bg)] md:flex"
        data-mode={mode === "auto" ? "auto" : mode}
      >
        <div className="flex h-20 items-center gap-2 px-5">
          <Link href={area === "admin" ? "/admin" : "/"} className="flex min-w-0 items-center gap-2.5" aria-label="TIDO, inicio">
            <TidoMark size={34} className="shrink-0 text-white" />
            <span className="anc-side-label truncate font-display text-xl text-white">
              TIDO {area === "admin" || caja === "no" ? <span className="text-[var(--anc-accent)]">{area === "admin" ? "Admin" : "Tickets"}</span> : null}
            </span>
          </Link>
        </div>

        <nav aria-label={config.label} className="scrollbar-none flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
          {config.side.map(({ label, href, icon: Icon, match, action, locked }) => {
            const active = match(pathname);
            if (action === "search") {
              return (
                <button key={href + label} type="button" title={label} onClick={() => setSearchOpen(true)} className="anc-nav-item group block text-left">
                  <span className="anc-nav-press flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-[var(--anc-muted-text)] group-hover:bg-white/5 group-hover:text-white">
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="anc-side-label truncate">{label}</span>
                  </span>
                </button>
              );
            }
            return (
              <Link
                key={href}
                href={href}
                title={locked ? `${label}, con candado` : label}
                aria-current={active ? "page" : undefined}
                className="anc-nav-item group block"
              >
                <NavItemBody label={label} icon={Icon} active={active} variant="side" locked={locked} />
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1 border-t border-[var(--anc-border)] p-3">
          {footerLink ? (
            <Link href={footerLink.href} title={footerLink.label} className="anc-nav-item group block">
              <NavItemBody label={footerLink.label} icon={footerLink.icon} active={false} variant="side" />
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setMode((value) => (value === "open" || (value === "auto" && isWide()) ? "closed" : "open"))}
            aria-label="Colapsar o expandir la barra lateral"
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-[var(--anc-muted-text)] transition-colors hover:bg-white/5 hover:text-white"
          >
            <ChevronIcon className="h-5 w-5 shrink-0" />
            <span className="anc-side-label">Colapsar</span>
          </button>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              title="Cerrar sesión"
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-[var(--anc-muted-text)] transition-colors hover:bg-white/5 hover:text-white"
            >
              <LogoutIcon className="h-5 w-5 shrink-0" />
              <span className="anc-side-label">Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>
      {area === "admin" ? <AdminSearch open={searchOpen} onClose={() => setSearchOpen(false)} /> : null}
    </>
  );
}

/**
 * Contenido de un ítem del menú. Vive dentro del <Link> para leer su estado
 * real de navegación (useLinkStatus): en cuanto se toca, el ítem se ve activo
 * sin esperar al servidor. Si la navegación falla o se cancela, `pending`
 * vuelve a false y el ítem regresa a su estado anterior; no hay temporizadores.
 */
function NavItemBody({
  label,
  icon: Icon,
  active,
  variant,
  locked = false,
}: {
  label: string;
  icon: ComponentType<IconProps>;
  active: boolean;
  variant: "bottom" | "side";
  locked?: boolean;
}) {
  const { pending } = useLinkStatus();
  const on = active || pending;

  if (variant === "bottom") {
    return (
      <span
        data-pending={pending ? "true" : undefined}
        className={`anc-nav-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
          on ? "text-[var(--anc-accent)]" : "text-[var(--anc-muted-text)]"
        }`}
      >
        {locked ? <span className="anc-lock"><Icon className="h-6 w-6" /><LockIcon /></span> : <Icon className="h-6 w-6" />}
        {label}
        {locked ? <span className="sr-only">, con candado</span> : null}
        {pending ? <span hidden data-nav-pending="" /> : null}
      </span>
    );
  }

  return (
    <span
      data-pending={pending ? "true" : undefined}
      className={`anc-nav-press flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold ${
        on ? "bg-[var(--anc-accent)]/15 text-[var(--anc-accent)]" : "text-[var(--anc-muted-text)] group-hover:bg-white/5 group-hover:text-white"
      }`}
    >
      {locked ? <span className="anc-lock"><Icon className="h-5 w-5" /><LockIcon /></span> : <Icon className="h-5 w-5 shrink-0" />}
      <span className="anc-side-label truncate">{label}</span>
      {pending ? <span hidden data-nav-pending="" /> : null}
    </span>
  );
}

function isWide() {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;
}

function HomeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z" strokeLinejoin="round" />
    </svg>
  );
}

function MachineIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M8 7V3.5h8V7M7 7h10a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8.5 11h7M8.5 15.5h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HangerIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M9.5 7a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8l8.3 5.2c1 .7.6 2.3-.7 2.3H4.4c-1.3 0-1.7-1.6-.7-2.3L12 11" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PotIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M5 11h14v5.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V11ZM2.5 13H5M19 13h2.5M9 7.5c0-1.2 1-1.3 1-2.5M14 7.5c0-1.2 1-1.3 1-2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RegisterIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <rect x="6" y="3.5" width="12" height="17" rx="2.5" />
      <path d="M9 7.5h6M9.5 12h.01M12 12h.01M14.5 12h.01M9.5 15.5h.01M12 15.5h.01M14.5 15.5h.01" strokeLinecap="round" />
    </svg>
  );
}

function ScanIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" strokeLinecap="round" />
    </svg>
  );
}

function TicketIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a1.5 1.5 0 0 0 0 3v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a1.5 1.5 0 0 0 0-3V8Z" strokeLinejoin="round" />
      <path d="M10 6v12" strokeDasharray="2 3" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" strokeLinecap="round" />
    </svg>
  );
}

function QrIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v6M14 20h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function UserIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1-3.3 3.6-5 7-5s6 1.7 7 5" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BuildingIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SearchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </svg>
  );
}

function HeartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" strokeLinejoin="round" />
    </svg>
  );
}

function PulseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <path d="M3 12h4l2.5-6 5 12 2.5-6H21" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ShieldIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M12 3.5 5 6v5.5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6l-7-2.5Z" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LogoutIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      <path d="M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
