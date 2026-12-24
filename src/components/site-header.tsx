import Link from "next/link";
import TidoLogo from "@/components/tido-logo";
import { getVerifiedUser } from "@/lib/auth";

const linkClass =
  "min-h-11 items-center whitespace-nowrap transition-colors duration-200 hover:text-white active:text-[var(--anc-accent)]";

export default async function SiteHeader() {
  const user = await getVerifiedUser();

  return (
    <header className="anc-glass-bar sticky top-0 z-50">
      <div className="anc-glass mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 sm:px-4">
        <Link
          href="/"
          className="flex min-h-11 items-center text-white transition duration-100 active:scale-95"
          aria-label="TIDO Tickets, inicio"
        >
          <TidoLogo size={34} />
        </Link>

        <nav className="flex items-center gap-x-4 max-[339px]:gap-x-3 max-[339px]:text-xs font-mono text-sm font-semibold text-neutral-300 sm:gap-x-6">
          <Link href="/eventos" className={`${linkClass} ${user ? "hidden sm:inline-flex" : "inline-flex max-[389px]:hidden"}`}>
            Eventos
          </Link>
          {user ? (
            <>
              <Link href="/dashboard/events" className={`${linkClass} inline-flex`}>
                Mis eventos
              </Link>
              <Link href="/mis-entradas" className={`${linkClass} inline-flex`}>
                Mis entradas
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[18px] bg-white px-5 text-[var(--anc-ink)] transition duration-100 hover:bg-neutral-200 active:scale-95"
            >
              Ya tengo cuenta
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

/** Mismo encabezado sin sesión: se ve al instante mientras llega el estado del usuario. */
export function SiteHeaderFallback() {
  return (
    <header className="anc-glass-bar sticky top-0 z-50">
      <div className="anc-glass mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 sm:px-4">
        <Link
          href="/"
          className="flex min-h-11 items-center text-white"
          aria-label="TIDO Tickets, inicio"
        >
          <TidoLogo size={34} />
        </Link>
        <div className="min-h-11" aria-hidden="true" />
      </div>
    </header>
  );
}
