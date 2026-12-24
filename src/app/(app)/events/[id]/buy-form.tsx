"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { TicketType } from "@/lib/database.types";
import { priceOrder } from "@/lib/pricing";
import {
  formatChileDate,
  isLastTickets,
  remainingTickets,
  sortTiers,
  tierStatus,
  type TierStatus,
} from "@/lib/tiers";
import { TierCountdown, TierStatusBadge, useTierClock } from "@/components/tier-status";
import CheckoutIdentityForm, { EMPTY_BUYER, type BuyerErrors, type BuyerValues } from "@/components/checkout-identity-form";
import { EMPTY_IDENTITY, type IdentityErrors, type IdentityValues } from "@/components/identity-fields";
import { entryId, expectedEntries, FULL_NAME_ERROR, splitFullName, validateAttendees, validateBuyer } from "@/lib/guest-buyer";
import { payButtonLabel } from "@/lib/pay-button";

/** Cada tipo de entrada toma un color del sistema "Retro Future", en orden de aparición. */
const TIER_ACCENTS = [
  { base: "#FF206E", light: "#FF6FA0", ink: "#f5f4f1" }, // magenta -> texto claro
  { base: "#FBFF12", light: "#FFFF75", ink: "#160f00" }, // amarillo -> texto oscuro
  { base: "#41EAD4", light: "#8FF6EA", ink: "#062622" }, // turquesa -> texto oscuro
  { base: "#222222", light: "#4a4a4a", ink: "#f5f4f1" }, // charcoal -> texto claro
] as const;

interface PreviewTotals {
  baseTotal: number;
  discountTotal: number;
  serviceFeeAmount: number;
  totalAmount: number;
}

/** Texto de estado de una tanda que no está en venta. */
function statusDetail(tt: TicketType, status: TierStatus): string | null {
  switch (status) {
    case "upcoming":
      return `Abre el ${formatChileDate(tt.sales_start)}`;
    case "ended":
      return tt.sales_end ? `Venta cerrada el ${formatChileDate(tt.sales_end)}` : "Venta cerrada";
    case "sold_out":
      return "Se agotaron las entradas de esta tanda";
    case "paused":
      return "Pausada por el productor";
    default:
      return null;
  }
}

/** Mensaje destacado cuando ninguna tanda se puede comprar. */
function NoSaleBanner({
  tiers,
  statusById,
}: {
  tiers: TicketType[];
  statusById: Map<string, TierStatus>;
}) {
  const upcoming = tiers
    .filter((t) => statusById.get(t.id) === "upcoming" && t.sales_start)
    .map((t) => t.sales_start!)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  const statuses = [...statusById.values()];
  let title: string;
  if (upcoming.length > 0) title = `La venta abre el ${formatChileDate(upcoming[0])}`;
  else if (statuses.every((st) => st === "sold_out")) title = "Entradas agotadas";
  else if (statuses.some((st) => st === "paused") && !statuses.some((st) => st === "ended")) title = "La venta está pausada por el productor";
  else title = "La venta terminó";
  return (
    <div role="status" className="rounded-2xl border border-white/25 bg-white/[.07] px-4 py-4">
      <p className="font-mono text-xs font-bold text-neutral-400">Por ahora no se puede comprar</p>
      <p className="mt-1 text-lg font-black leading-tight text-white">{title}</p>
    </div>
  );
}

export default function BuyForm({
  eventId,
  eventSlug,
  ticketTypes: rawTicketTypes,
  isLoggedIn,
  serverNow,
  salesSuspended = false,
  guestCheckout = false,
}: {
  eventId: string;
  eventSlug: string;
  ticketTypes: TicketType[];
  isLoggedIn: boolean;
  /** Hora del servidor al renderizar: primer render y corrección del reloj del navegador. */
  serverNow: number;
  /** La productora está suspendida: no se puede comprar nada. */
  salesSuspended?: boolean;
  /** La productora activó la compra directa: quien no tiene sesión paga poniendo sus datos (las gratis piden Google). */
  guestCheckout?: boolean;
}) {
  const ticketTypes = useMemo(() => sortTiers(rawTicketTypes), [rawTicketTypes]);
  const now = useTierClock(serverNow, ticketTypes);
  const statusById = useMemo(() => {
    const map = new Map<string, TierStatus>();
    for (const tt of ticketTypes) map.set(tt.id, tierStatus(tt, now));
    return map;
  }, [ticketTypes, now]);
  const anyOnSale = !salesSuspended && [...statusById.values()].some((st) => st === "on_sale");
  const [closedNotice, setClosedNotice] = useState<string[]>([]);
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [codeMessage, setCodeMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const [discounted, setDiscounted] = useState<PreviewTotals | null>(null);
  // Datos que se piden a TODOS al comprar (con o sin cuenta, de pago o gratis): los de quien compra y los de
  // quien usa cada entrada (en la puerta el documento se compara con el carné).
  const [buyer, setBuyer] = useState<BuyerValues>(EMPTY_BUYER);
  const [buyerErrors, setBuyerErrors] = useState<BuyerErrors>({});
  const [firstIsMe, setFirstIsMe] = useState(true);
  const [entryValues, setEntryValues] = useState<Record<string, IdentityValues>>({});
  const [entryErrors, setEntryErrors] = useState<Record<string, IdentityErrors>>({});
  // Compra directa: sin sesión, la productora permite pagar poniendo los datos.
  const guestMode = guestCheckout && !isLoggedIn;

  // Si una tanda con cantidades elegidas deja de estar en venta mientras la página
  // está abierta, se limpia la selección y se avisa (ajuste de estado durante el render).
  const staleIds = Object.entries(quantities)
    .filter(([id, qty]) => qty > 0 && statusById.has(id) && statusById.get(id) !== "on_sale")
    .map(([id]) => id);
  if (staleIds.length > 0) {
    setQuantities((prev) => {
      const next = { ...prev };
      for (const id of staleIds) delete next[id];
      return next;
    });
    setClosedNotice((prev) => [
      ...prev,
      ...staleIds.map((id) => ticketTypes.find((t) => t.id === id)?.name ?? "").filter(Boolean),
    ]);
  }

  // En el orden de las tandas en pantalla: así la entrada "n" del formulario es la misma que ve el servidor.
  const cartItems = useMemo(
    () =>
      ticketTypes
        .filter((tt) => (quantities[tt.id] ?? 0) > 0)
        .map((tt) => ({ ticketTypeId: tt.id, quantity: quantities[tt.id] })),
    [quantities, ticketTypes]
  );
  const entryRows = useMemo(
    () =>
      expectedEntries(cartItems).map((e) => ({
        ...e,
        tierName: ticketTypes.find((t) => t.id === e.ticketTypeId)?.name ?? "Entrada",
      })),
    [cartItems, ticketTypes]
  );

  // Sin código: precio calculado en el navegador con la misma función que usa el servidor.
  const plain = useMemo(
    () =>
      priceOrder(
        cartItems.map((i) => ({
          ticketTypeId: i.ticketTypeId,
          basePrice: Number(ticketTypes.find((t) => t.id === i.ticketTypeId)?.base_price ?? 0),
          quantity: i.quantity,
        })),
        null
      ),
    [cartItems, ticketTypes]
  );

  const totals: PreviewTotals =
    appliedCode && discounted && cartItems.length > 0
      ? discounted
      : {
          baseTotal: plain.baseTotal,
          discountTotal: 0,
          serviceFeeAmount: plain.serviceFeeAmount,
          totalAmount: plain.totalAmount,
        };
  const totalQty = Object.values(quantities).reduce((a, b) => a + b, 0);
  const isFree = totalQty > 0 && totals.totalAmount === 0;

  async function validateCode(code: string, items: typeof cartItems) {
    setCodeChecking(true);
    try {
      const res = await fetch("/api/checkout/validate-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, items, code }),
      });
      const data = await res.json();
      if (!data.valid) {
        setAppliedCode(null);
        setDiscounted(null);
        setCodeMessage({ ok: false, text: data.message ?? "Código inválido" });
        return;
      }
      setAppliedCode(code);
      setDiscounted({
        baseTotal: data.baseTotal,
        discountTotal: data.discountTotal,
        serviceFeeAmount: data.serviceFeeAmount,
        totalAmount: data.totalAmount,
      });
      setCodeMessage({
        ok: true,
        text: `Código ${code} aplicado: -$${Number(data.discountTotal).toLocaleString("es-CL")}`,
      });
    } catch {
      setCodeMessage({ ok: false, text: "No se pudo validar el código" });
    } finally {
      setCodeChecking(false);
    }
  }

  // Si el carrito cambia con un código aplicado, se recalcula el descuento.
  useEffect(() => {
    if (!appliedCode || cartItems.length === 0) return;
    const timer = setTimeout(() => void validateCode(appliedCode, cartItems), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems, appliedCode]);

  function setQty(ticketTypeId: string, value: number, max: number) {
    setClosedNotice([]);
    const clamped = Math.max(0, Math.min(value, max));
    setQuantities((prev) => ({ ...prev, [ticketTypeId]: clamped }));
  }

  async function handleCheckout() {
    // Sin sesión: o paga como invitado (si la productora lo permite y no es gratis) o inicia sesión.
    if (!isLoggedIn && (!guestMode || isFree)) {
      router.push(`/login?next=${encodeURIComponent(`/${eventSlug}`)}`);
      return;
    }

    // Los datos se piden a todos. Se revisan aquí para avisar al tiro; el servidor vuelve a revisarlos.
    // Nombre y apellido se escriben en una sola casilla; al servidor viajan separados.
    const lines = cartItems.map((i) => ({ ticketTypeId: i.ticketTypeId, quantity: i.quantity }));
    const buyerName = splitFullName(buyer.fullName);
    if (!buyerName) {
      setBuyerErrors({ fullName: FULL_NAME_ERROR });
      setEntryErrors({});
      setError(null);
      document.getElementById("buyer-fullName")?.focus();
      return;
    }
    const checkedBuyer = validateBuyer({ ...buyer, ...buyerName }, isLoggedIn ? "sesion@ok.cl" : null);
    if (!checkedBuyer.ok) {
      const field = checkedBuyer.field === "firstName" || checkedBuyer.field === "lastName" ? "fullName" : checkedBuyer.field;
      setBuyerErrors({ [field]: field === "fullName" ? FULL_NAME_ERROR : checkedBuyer.error });
      setEntryErrors({});
      setError(null);
      document.getElementById(field === "email" ? "buyer-email" : field === "phone" ? "buyer-phone" : `buyer-${field}`)?.focus();
      return;
    }
    const attendeeInputs = entryRows.map((e, i) => {
      const identity: IdentityValues = i === 0 && firstIsMe ? buyer : (entryValues[entryId(e)] ?? EMPTY_IDENTITY);
      const name = splitFullName(identity.fullName);
      return {
        ticketTypeId: e.ticketTypeId,
        seq: e.seq,
        firstName: name?.firstName ?? identity.fullName,
        lastName: name?.lastName ?? "",
        documentType: identity.documentType,
        document: identity.document,
      };
    });
    const checkedAttendees = validateAttendees(attendeeInputs, expectedEntries(lines));
    if (!checkedAttendees.ok) {
      setBuyerErrors({});
      if (checkedAttendees.entry && checkedAttendees.field) {
        const field = checkedAttendees.field === "document" ? "document" : "fullName";
        const text = field === "fullName" ? FULL_NAME_ERROR : checkedAttendees.error;
        setEntryErrors({ [checkedAttendees.entry]: { [field]: text } });
        const idx = entryRows.findIndex((e) => entryId(e) === checkedAttendees.entry);
        document.getElementById(`entry-${idx}-${field}`)?.focus();
      } else {
        setEntryErrors({});
        setError(checkedAttendees.error);
      }
      return;
    }
    setBuyerErrors({});
    setEntryErrors({});

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          items: cartItems,
          discountCode: appliedCode,
          buyer: {
            firstName: buyerName.firstName,
            lastName: buyerName.lastName,
            documentType: buyer.documentType,
            document: buyer.document,
            phone: buyer.phone,
            // Sin cuenta de Google el correo se escribe; con cuenta sale de la sesión.
            ...(isLoggedIn ? {} : { email: buyer.email, website: buyer.website }),
          },
          attendees: attendeeInputs,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Un dato mal escrito que solo el servidor detectó: se marca en su campo.
        if (data.scope === "buyer" && typeof data.field === "string") {
          const field = data.field === "firstName" || data.field === "lastName" ? "fullName" : data.field;
          setBuyerErrors({ [field]: field === "fullName" ? FULL_NAME_ERROR : data.error });
          setLoading(false);
          return;
        }
        if (data.scope === "attendee") {
          if (typeof data.entry === "string" && typeof data.field === "string") {
            const field = data.field === "document" ? "document" : "fullName";
            setEntryErrors({ [data.entry]: { [field]: field === "fullName" ? FULL_NAME_ERROR : data.error } });
          } else setError(String(data.error ?? "Revisa los datos de las entradas."));
          setLoading(false);
          return;
        }
        throw new Error(data.error ?? "No se pudo iniciar el pago");
      }

      window.location.href = data.redirectUrl ?? data.initPoint;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {salesSuspended ? (
        <div role="status" className="rounded-2xl border border-white/25 bg-white/[.07] px-4 py-4">
          <p className="font-mono text-xs font-bold text-neutral-400">Por ahora no se puede comprar</p>
          <p className="mt-1 text-lg font-black leading-tight text-white">Las ventas de este evento no están disponibles por ahora.</p>
        </div>
      ) : !anyOnSale ? (
        <NoSaleBanner tiers={ticketTypes} statusById={statusById} />
      ) : null}

      {closedNotice.length > 0 ? (
        <p role="status" className="rounded-xl border border-white/20 bg-white/[.06] px-4 py-3 text-sm text-white">
          {closedNotice.length === 1
            ? `La tanda "${closedNotice[0]}" acaba de cerrar y la quitamos de tu selección.`
            : `Las tandas ${closedNotice.map((n) => `"${n}"`).join(", ")} acaban de cerrar y las quitamos de tu selección.`}
        </p>
      ) : null}

      {ticketTypes.map((tt, index) => {
        const status = statusById.get(tt.id) ?? "on_sale";
        const onSale = status === "on_sale" && !salesSuspended;
        const remaining = remainingTickets(tt);
        const qty = onSale ? (quantities[tt.id] ?? 0) : 0;
        const last = onSale && isLastTickets(tt);
        // Con flyer, todas las entradas van en su color; sin él, cada una con el suyo.
        const own = TIER_ACCENTS[index % TIER_ACCENTS.length];
        const accent = {
          base: `var(--flyer-accent, ${own.base})`,
          light: `var(--flyer-hover, ${own.light})`,
          ink: `var(--flyer-ink, ${own.ink})`,
        };
        const ink = qty > 0 ? accent.ink : "var(--anc-text)";
        const tierStyle = {
          "--tier-accent": accent.base,
          "--tier-accent-light": accent.light,
          "--tier-ink": ink,
          borderLeftColor: onSale ? accent.base : "var(--anc-border)",
          ...(qty > 0 ? { backgroundColor: accent.base, borderColor: accent.base } : {}),
        } as CSSProperties;
        const nameColor = qty > 0 ? accent.ink : onSale ? "var(--anc-text)" : "var(--anc-text-2)";
        const priceColor = qty > 0 ? accent.ink : undefined;
        const detail = statusDetail(tt, status);
        return (
          <div
            key={tt.id}
            style={tierStyle}
            data-tier-status={status}
            className={`flex items-center justify-between gap-3 rounded-xl border border-l-4 px-4 py-3.5 transition ${
              qty > 0 ? "" : onSale ? "border-[var(--anc-border)] bg-[var(--anc-surface)]" : "border-[var(--anc-border)] bg-[var(--anc-fill-soft)]"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1.5">
                <TierStatusBadge status={status} />
              </div>
              <p className="break-words font-semibold" style={{ color: nameColor }}>
                {tt.name}
              </p>
              <p className={qty > 0 ? "text-sm" : "text-sm text-neutral-400"} style={priceColor ? { color: priceColor } : undefined}>
                {Number(tt.base_price) === 0 ? "Gratis" : `$${Number(tt.base_price).toLocaleString("es-CL", { maximumFractionDigits: 0 })}`}
                {onSale && !last ? ` · ${remaining} disponibles` : ""}
              </p>
              {onSale ? (
                <div className="mt-1 flex flex-col gap-0.5 text-sm" style={{ color: qty > 0 ? accent.ink : undefined }}>
                  {last ? (
                    <span className="font-bold" style={{ color: qty > 0 ? accent.ink : "var(--anc-accent)" }}>
                      {remaining === 1 ? "¡Última entrada!" : `¡Últimas ${remaining} entradas!`}
                    </span>
                  ) : null}
                  {tt.sales_end ? (
                    <TierCountdown endIso={tt.sales_end} now={now} className={qty > 0 ? "font-semibold" : "font-semibold text-neutral-200"} />
                  ) : null}
                </div>
              ) : detail ? (
                <p className="mt-1 text-sm text-neutral-300">{detail}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label={`Quitar una entrada de ${tt.name}`}
                onClick={() => setQty(tt.id, qty - 1, remaining)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--tier-ink)]/30 text-lg text-[var(--tier-ink)] transition duration-100 hover:border-[var(--tier-ink)] active:scale-90 disabled:opacity-30 disabled:active:scale-100"
                disabled={!onSale || qty === 0}
              >
                −
              </button>
              <span key={qty} className="anc-qty-pop w-5 text-center font-black" style={{ color: onSale ? ink : "var(--anc-muted-text)" }}>
                {qty}
              </span>
              <button
                type="button"
                aria-label={`Agregar una entrada de ${tt.name}`}
                onClick={() => setQty(tt.id, qty + 1, remaining)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--tier-ink)]/30 text-lg text-[var(--tier-ink)] transition duration-100 hover:border-[var(--tier-ink)] active:scale-90 disabled:opacity-30 disabled:active:scale-100"
                disabled={!onSale}
              >
                +
              </button>
            </div>
          </div>
        );
      })}

      {(isLoggedIn || guestMode) && totalQty > 0 && !(codeOpen || appliedCode || codeInput.trim() || codeMessage) ? (
        // Escondido para no distraer: casi nadie lo usa. Un toque abre la casilla.
        <button
          type="button"
          onClick={() => setCodeOpen(true)}
          className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-[var(--anc-accent-light)] underline underline-offset-2"
        >
          ¿Tienes un código de descuento?
        </button>
      ) : null}

      {(isLoggedIn || guestMode) && totalQty > 0 && (codeOpen || appliedCode || codeInput.trim() || codeMessage) ? (
        <div className="rounded-xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4">
          <label htmlFor="discount-code" className="font-mono text-xs font-bold text-neutral-500">
            Código de descuento
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="discount-code"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="CÓDIGO"
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-transparent px-3 py-2 font-mono text-sm uppercase text-[var(--anc-text)] placeholder:text-[var(--anc-muted-text)] focus:border-[var(--anc-accent)] focus:outline-none"
            />
            <button
              type="button"
              disabled={!codeInput.trim() || codeChecking}
              onClick={() => void validateCode(codeInput.trim().toUpperCase().replace(/\s+/g, ""), cartItems)}
              className="shrink-0 rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-[var(--anc-text)] transition hover:border-[var(--anc-accent-light)] disabled:opacity-40"
            >
              {codeChecking ? "…" : "Aplicar"}
            </button>
          </div>
          {codeMessage ? (
            <p role="status" className={`mt-2 text-xs ${codeMessage.ok ? "text-emerald-400" : "text-red-400"}`}>
              {codeMessage.text}
            </p>
          ) : null}
        </div>
      ) : null}

      {totalQty > 0 ? (
        <div className="rounded-xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4 font-mono text-xs text-neutral-400">
          <div className="flex justify-between">
            <span className="">Subtotal entradas</span>
            <span className="text-[var(--anc-text)]">${(totals.baseTotal + totals.discountTotal).toLocaleString("es-CL", { maximumFractionDigits: 0 })}</span>
          </div>
          {totals.discountTotal > 0 ? (
            <div className="mt-1.5 flex justify-between text-emerald-400">
              <span className="">Descuento</span>
              <span>-${totals.discountTotal.toLocaleString("es-CL", { maximumFractionDigits: 0 })}</span>
            </div>
          ) : null}
          {!isFree ? (
            <div className="mt-1.5 flex justify-between">
              <span className="">Cargo por servicio (10%)</span>
              <span className="text-[var(--anc-text)]">${totals.serviceFeeAmount.toLocaleString("es-CL", { maximumFractionDigits: 0 })}</span>
            </div>
          ) : null}
          <div className="mt-3 flex justify-between border-t border-white/10 pt-3 text-sm font-bold text-[var(--anc-text)]">
            <span className="" style={{ color: "var(--anc-text)" }}>Total a pagar</span>
            <span>{isFree ? "Gratis" : `$${totals.totalAmount.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`}</span>
          </div>
        </div>
      ) : null}

      {totalQty > 0 && (isLoggedIn || (guestMode && !isFree)) ? (
        <>
          <CheckoutIdentityForm
            buyer={buyer}
            buyerErrors={buyerErrors}
            onBuyer={setBuyer}
            showEmail={!isLoggedIn}
            entries={entryRows}
            firstIsMe={firstIsMe}
            onFirstIsMe={setFirstIsMe}
            entryValues={entryValues}
            entryErrors={entryErrors}
            onEntry={(key, v) => setEntryValues((prev) => ({ ...prev, [key]: v }))}
            disabled={loading}
          />
          {guestMode ? (
            <p className="text-center text-xs text-neutral-400">
              ¿Prefieres entrar con Google?{" "}
              <a
                href={`/login?next=${encodeURIComponent(`/${eventSlug}`)}`}
                className="font-semibold text-[var(--anc-accent-light)] underline underline-offset-2"
              >
                Inicia sesión
              </a>
            </p>
          ) : null}
        </>
      ) : null}

      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {/* Botón principal: grande, de ancho completo y pegado abajo mientras se llena el formulario. */}
      <div className="sticky bottom-0 z-20 -mx-1 bg-gradient-to-t from-[var(--anc-bg)] from-70% to-transparent px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-5">
        <button
          type="button"
          onClick={handleCheckout}
          disabled={totalQty === 0 || loading || !anyOnSale}
          data-cursor-hover
          className="neon neon--lg w-full"
        >
          {payButtonLabel({
            loading,
            isFree,
            anyOnSale,
            totalQty,
            canProceed: isLoggedIn || (guestMode && !isFree),
            totalAmount: totals.totalAmount,
          })}
        </button>
      </div>
    </div>
  );
}
