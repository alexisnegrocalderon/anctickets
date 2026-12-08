"use client";

/**
 * ANC dashboard: crear un evento en 3 pasos.
 *   1 · Lo básico   — nombre, fecha, lugar y flyer (todo lo demás, opcional y plegado).
 *   2 · Entradas    — plantillas de un toque, o una entrada armada a mano.
 *   3 · Revisar y publicar — vista previa como la ve el comprador y qué falta.
 * La barra de pasos es tocable: cualquier paso ya visitado se puede abrir para
 * volver (el estado vive en este componente). Apenas hay nombre y fecha el evento
 * queda guardado como borrador; si la productora abandona, retoma desde
 * "Eventos" → editar. Las acciones del servidor son las de siempre: este
 * componente solo cambia cómo se piden los datos.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  createDraftEvent,
  updateEvent,
  createTicketType,
  updateTicketTypeForm,
  deleteTicketTypeForm,
  setEventStatus,
} from "@/app/dashboard/events/actions";
import { Button, Field, Input, Textarea } from "@/components/dashboard/ui";
import ImageUpload from "@/components/dashboard/image-upload";
import TierFields, { EMPTY_TIER_DRAFT, tierDraftError, type TierDraft } from "@/components/dashboard/tier-fields";
import { isoToChileInput, chileLocalToIso } from "@/lib/datetime";
import { tierDatesSummary } from "@/lib/tiers";
import { isValidHex } from "@/lib/color";
import { EVENT_THEME_OPTIONS, EVENT_THEME_STYLES, resolveEventTheme } from "@/lib/event-themes";
import { slugify } from "@/lib/slug";
import { TICKET_TEMPLATES, buildTemplateTiers, templateError, type TemplateId } from "@/lib/ticket-templates";
import type { EventTheme } from "@/lib/database.types";

const SITE_HOST = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "") || "tickets.ancdigital.cl";

/** Una tanda ya guardada en la base como parte del borrador (id real). */
type DraftTicketType = {
  id: string;
  name: string;
  base_price: number;
  quantity: number;
  sales_start: string | null;
  sales_end: string | null;
};

const clp = (n: number) => `$${n.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`;

function tierToDraft(tt: DraftTicketType): TierDraft {
  return {
    name: tt.name,
    price: String(tt.base_price),
    quantity: String(tt.quantity),
    start: isoToChileInput(tt.sales_start),
    end: isoToChileInput(tt.sales_end),
    paused: false,
  };
}

/** Tarjeta de una tanda del borrador, con Editar y Quitar (con confirmación breve). */
function TierSummary({
  tier,
  editing,
  confirming,
  busy,
  onEdit,
  onAskRemove,
  onCancelRemove,
  onRemove,
}: {
  tier: DraftTicketType;
  editing: boolean;
  confirming: boolean;
  busy: boolean;
  onEdit: () => void;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onRemove: () => void;
}) {
  return (
    <li
      className={`rounded-2xl border p-4 ${
        editing ? "border-[var(--anc-vermilion)]/60 bg-[var(--anc-vermilion)]/[.06]" : "border-white/10 bg-white/[.03]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-base font-semibold text-[#f5f4f1]">{tier.name}</p>
        <p className="shrink-0 text-sm text-neutral-300">{tier.base_price === 0 ? "Gratis" : clp(tier.base_price)}</p>
      </div>
      <p className="mt-0.5 text-sm text-neutral-400">Cupo {tier.quantity}</p>
      <p className="mt-1 text-sm text-neutral-300">{tierDatesSummary(tier)}</p>
      {editing ? (
        <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-[.14em] text-[var(--anc-vermilion)]">
          Editando abajo
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
        {confirming ? (
          <>
            <span className="mr-auto text-sm text-neutral-200">¿Quitar esta tanda?</span>
            <Button variant="danger" disabled={busy} onClick={onRemove}>
              Sí, quitar
            </Button>
            <Button variant="outline" disabled={busy} onClick={onCancelRemove}>
              No
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" disabled={busy} onClick={onEdit} aria-label={`Editar ${tier.name}`}>
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5Z" strokeLinejoin="round" />
              </svg>
              Editar
            </Button>
            <Button variant="danger" disabled={busy} onClick={onAskRemove} aria-label={`Quitar ${tier.name}`}>
              Quitar
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

const STEP_LABELS = ["Lo básico", "Entradas", "Revisar y publicar"] as const;
const TOTAL_STEPS = STEP_LABELS.length;

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

const slideVariants = {
  enter: (direction: number) => ({ x: direction > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction > 0 ? -48 : 48, opacity: 0 }),
};

/** Vista previa de la página pública, en vivo: así la ve quien va a comprar. */
function LivePreview({
  theme,
  accentColor,
  organizerLogoUrl,
  title,
  eventDate,
  venue,
  imageUrl,
  tiers,
}: {
  theme: EventTheme;
  accentColor: string | null;
  organizerLogoUrl: string;
  title: string;
  eventDate: string;
  venue: string;
  imageUrl: string;
  tiers: DraftTicketType[];
}) {
  const style = resolveEventTheme(theme, accentColor);
  const date = eventDate ? new Date(eventDate) : null;

  return (
    <div>
      <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500">
        Así lo ve quien compra, en vivo
      </p>
      <div className="anc-on-dark overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0d] shadow-[0_20px_50px_-20px_rgba(0,0,0,.7)]">
        <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-neutral-900">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span
              className="text-xs font-semibold text-neutral-600"
              style={{ backgroundImage: `radial-gradient(circle at 50% 30%, ${style.from}22, transparent 70%)` }}
            >
              Sin imagen todavía
            </span>
          )}
        </div>
        <div
          className="flex items-center justify-between px-4 py-2.5"
          style={{ backgroundImage: `linear-gradient(to right, ${style.from}, ${style.to})` }}
        >
          {organizerLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={organizerLogoUrl} alt="" className="h-5 max-w-[40%] object-contain" />
          ) : (
            <span className="text-xs font-black italic tracking-tight" style={{ color: style.ink }}>
              Tu marca
            </span>
          )}
        </div>
        <div className="p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]" style={{ color: style.text }}>
            {venue || "Tu recinto"}
          </p>
          <p className="mt-1 text-xl font-black leading-tight text-[#f5f4f1]">
            {title || "Nombre de tu fiesta"}
          </p>
          <p className="mt-3 font-mono text-xs text-neutral-500">
            {date
              ? date.toLocaleString("es-CL", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
              : "Fecha por definir"}
          </p>
          {tiers.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-1.5 border-t border-white/10 pt-3">
              {tiers.map((tt) => (
                <li key={tt.id} className="flex items-center justify-between gap-3 text-sm text-neutral-200">
                  <span className="min-w-0 truncate">{tt.name}</span>
                  <span className="shrink-0 font-semibold text-white">{tt.base_price === 0 ? "Gratis" : clp(tt.base_price)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-4 border-t border-white/10 pt-3 font-mono text-[9px] uppercase tracking-[.16em] text-neutral-600">
            Powered by ANC Tickets
          </p>
        </div>
      </div>
    </div>
  );
}

export default function EventWizard({ mpConnected = true }: { mpConnected?: boolean }) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [eventId, setEventId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [theme, setTheme] = useState<EventTheme>("magenta");
  const [accentColor, setAccentColor] = useState("#FF206E");
  const [organizerLogoUrl, setOrganizerLogoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [ticketTypes, setTicketTypes] = useState<DraftTicketType[]>([]);
  const [tierDraft, setTierDraft] = useState<TierDraft>(EMPTY_TIER_DRAFT);
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const tierFormRef = useRef<HTMLDivElement>(null);

  // Plantillas de entradas
  const [templateId, setTemplateId] = useState<TemplateId>("tandas");
  const [templatePrice, setTemplatePrice] = useState("");
  const [templateQty, setTemplateQty] = useState("");

  function buildFormData() {
    const data = new FormData();
    data.set("title", title);
    data.set("event_date", eventDate);
    data.set("venue", venue);
    data.set("description", description);
    data.set("image_url", imageUrl);
    data.set("theme", theme);
    data.set("accent_color", theme === "custom" && isValidHex(accentColor) ? accentColor : "");
    data.set("organizer_logo_url", organizerLogoUrl);
    data.set("slug", customSlug);
    return data;
  }

  /** En producción Next oculta los errores lanzados por el servidor (ej. "#441"); no se los mostramos al usuario. */
  function readableError(err: unknown, fallback: string) {
    const message = err instanceof Error ? err.message : "";
    if (!message || /^An error occurred|#\d+|digest|Server Components render/i.test(message)) return fallback;
    return message;
  }

  async function persist(): Promise<string | null> {
    setSaving(true);
    setError(null);

    try {
      if (!eventId) {
        const created = await createDraftEvent(buildFormData());
        setEventId(created.id);
        // El slug real puede llevar un sufijo si hubo colisión (ej. "-2"); si
        // se reenviara el texto original en el próximo guardado, chocaría con
        // el evento ajeno que causó la colisión. Se sincroniza al resultado.
        setCustomSlug(created.slug);
        return created.id;
      } else {
        await updateEvent(eventId, buildFormData());
      }
      return eventId;
    } catch (err) {
      setError(readableError(err, "No se pudo guardar el borrador. Revisa tu conexión e inténtalo de nuevo."));
      return null;
    } finally {
      setSaving(false);
    }
  }

  const persistable = title.trim().length > 0 && eventDate.length > 0;

  /** Cambia de paso guardando el borrador cuando corresponde. No borra nada. */
  async function go(target: number) {
    if (saving || target === step || target < 0 || target >= TOTAL_STEPS) return;
    const forward = target > step;

    if (forward && step === 0) {
      if (title.trim().length === 0) {
        setError("Escribe el nombre de tu evento para seguir.");
        return;
      }
      if (eventDate.length === 0) {
        setError("Elige la fecha y hora de tu evento para seguir.");
        return;
      }
    }

    // Con nombre y fecha hay borrador: se crea al avanzar o se actualiza al moverse.
    if (persistable && (eventId !== null || forward)) {
      const ok = await persist();
      if (!ok) return;
    }

    setError(null);
    setDirection(forward ? 1 : -1);
    setStep(target);
    setMaxStep((value) => Math.max(value, target));
  }

  function goNext() {
    return go(step + 1);
  }

  function goBack() {
    return go(step - 1);
  }

  /** Solo los pasos ya visitados son tocables en la barra. */
  function goToVisited(target: number) {
    if (target > maxStep) return;
    return go(target);
  }

  function resetTierForm() {
    setTierDraft(EMPTY_TIER_DRAFT);
    setEditingTierId(null);
  }

  function startEditTier(tier: DraftTicketType) {
    setConfirmRemoveId(null);
    setEditingTierId(tier.id);
    setCustomOpen(true);
    setTierDraft(tierToDraft(tier));
    setError(null);
    // Lleva la vista al formulario (sin animación si el usuario prefiere menos movimiento).
    requestAnimationFrame(() =>
      tierFormRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion ? "auto" : "smooth" })
    );
  }

  function tierFormData(draft: TierDraft) {
    const data = new FormData();
    data.set("name", draft.name);
    data.set("base_price", draft.price);
    data.set("quantity", draft.quantity);
    data.set("sales_start", draft.start);
    data.set("sales_end", draft.end);
    return data;
  }

  const tierDraftIncomplete = !tierDraft.name.trim() || tierDraft.price === "" || tierDraft.quantity === "";
  const tierDateError = tierDraftError(tierDraft, eventDate);

  /** Agrega la tanda o, si se está editando una, guarda los cambios (también en la base). */
  async function handleSubmitTier() {
    if (!eventId || tierDraftIncomplete || tierDateError) {
      if (!eventId) setError("Primero guarda el nombre y la fecha del evento para poder agregar entradas.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const data = tierFormData(tierDraft);
      const salesStart = tierDraft.start ? chileLocalToIso(tierDraft.start) : null;
      const salesEnd = tierDraft.end ? chileLocalToIso(tierDraft.end) : null;
      const fields = {
        name: tierDraft.name.trim(),
        base_price: Number(tierDraft.price),
        quantity: Number(tierDraft.quantity),
        sales_start: salesStart,
        sales_end: salesEnd,
      };

      if (editingTierId) {
        const result = await updateTicketTypeForm(eventId, editingTierId, null, data);
        if (result?.error) {
          setError(result.error);
          return;
        }
        setTicketTypes((list) => list.map((tt) => (tt.id === editingTierId ? { ...tt, ...fields } : tt)));
      } else {
        const created = await createTicketType(eventId, data);
        setTicketTypes((list) => [...list, { id: created.id, ...fields }]);
      }
      resetTierForm();
      setCustomOpen(false);
    } catch (err) {
      setError(readableError(err, "No se pudo guardar la tanda. Revisa los datos e inténtalo de nuevo."));
    } finally {
      setSaving(false);
    }
  }

  /** Crea de una vez las tandas de la plantilla elegida (una por una; si falla una, quedan las anteriores). */
  async function handleApplyTemplate() {
    if (!eventId) {
      setError("Primero guarda el nombre y la fecha del evento para poder agregar entradas.");
      return;
    }
    const price = Number(templatePrice || 0);
    const quantity = Number(templateQty);
    const problem = templateError(templateId, { price, quantity });
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const tiers = buildTemplateTiers(templateId, { price, quantity, eventDateLocal: eventDate, nowMs: Date.now() });
      for (const draft of tiers) {
        const created = await createTicketType(eventId, tierFormData(draft));
        setTicketTypes((list) => [
          ...list,
          {
            id: created.id,
            name: draft.name,
            base_price: Number(draft.price),
            quantity: Number(draft.quantity),
            sales_start: draft.start ? chileLocalToIso(draft.start) : null,
            sales_end: draft.end ? chileLocalToIso(draft.end) : null,
          },
        ]);
      }
    } catch (err) {
      setError(readableError(err, "No se pudieron crear las entradas. Revisa lo que quedó cargado e inténtalo de nuevo."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveTier(tier: DraftTicketType) {
    if (!eventId) return;
    setSaving(true);
    setError(null);
    try {
      const result = await deleteTicketTypeForm(eventId, tier.id, null);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setTicketTypes((list) => list.filter((tt) => tt.id !== tier.id));
      if (editingTierId === tier.id) resetTierForm();
      setConfirmRemoveId(null);
    } catch (err) {
      setError(readableError(err, "No se pudo quitar la tanda. Inténtalo de nuevo."));
    } finally {
      setSaving(false);
    }
  }

  async function handleFinish(publish: boolean) {
    if (saving) return;

    if (publish && !persistable) {
      // Sin nombre o fecha no hay borrador que publicar: decimos qué falta.
      setError(`No se puede publicar todavía. ${blockingIssues.map((issue) => issue.text).join(" ")}`);
      return;
    }

    let id = eventId;
    if (!id) {
      if (!persistable) {
        setError("Para guardar el borrador escribe al menos el nombre y elige la fecha del evento.");
        return;
      }
      id = await persist();
      if (!id) return;
    } else if (persistable) {
      // Deja guardado lo último que se tocó (por ejemplo, cambios hechos en este mismo paso).
      const ok = await persist();
      if (!ok) return;
    }

    setSaving(true);
    setError(null);

    try {
      if (publish) {
        const result = await setEventStatus(id, "published");
        if (result.error) {
          setError(result.error);
          setSaving(false);
          return;
        }
      }
      router.push(`/dashboard/events/${id}/edit${publish ? "?publicado=1" : ""}`);
    } catch (err) {
      setError(readableError(err, "No se pudo publicar. Tu borrador quedó guardado; revisa lo que falta e inténtalo de nuevo."));
      setSaving(false);
    }
  }

  type ReviewIssue = {
    id: string;
    text: string;
    blocking: boolean;
    label: string;
    step?: number;
    href?: string;
  };
  const hasPaidTicket = ticketTypes.some((tt) => tt.base_price > 0);
  const reviewIssues: ReviewIssue[] = [
    ...(title.trim().length === 0
      ? [{ id: "title", blocking: true, step: 0, label: "Poner nombre", text: "Tu evento no tiene nombre." }]
      : []),
    ...(eventDate.length === 0
      ? [{ id: "date", blocking: true, step: 0, label: "Elegir fecha", text: "Falta la fecha y hora del evento." }]
      : []),
    ...(ticketTypes.length === 0
      ? [
          {
            id: "tickets",
            blocking: true,
            step: 1,
            label: "Agregar entrada",
            text: "Aún no tienes ningún tipo de entrada. Sin al menos una, nadie puede comprar y no podemos publicar el evento.",
          },
        ]
      : []),
    ...(hasPaidTicket && !mpConnected
      ? [
          {
            id: "mp",
            blocking: true,
            href: "/dashboard/mercadopago/connect",
            label: "Conectar Mercado Pago",
            text: "Tienes entradas de pago y tu cuenta de Mercado Pago no está conectada. Tu borrador queda guardado.",
          },
        ]
      : []),
    ...(!imageUrl
      ? [
          {
            id: "image",
            blocking: false,
            step: 0,
            label: "Subir flyer",
            text: "Sin flyer, tu página se verá con un degradado. Es opcional, pero vende más con flyer.",
          },
        ]
      : []),
  ];
  const blockingIssues = reviewIssues.filter((issue) => issue.blocking);
  const stepTransition = prefersReducedMotion ? { duration: 0 } : SPRING;
  const selectedTemplate = TICKET_TEMPLATES.find((t) => t.id === templateId) ?? TICKET_TEMPLATES[0];

  return (
    <div className="mx-auto max-w-5xl">
      <nav aria-label="Pasos para crear tu evento" className="mb-3">
        <ol className="flex items-stretch gap-1.5">
          {STEP_LABELS.map((label, index) => {
            const visited = index <= maxStep;
            const current = index === step;
            return (
              <li key={label} className="min-w-0 flex-1">
                <button
                  type="button"
                  disabled={!visited || saving}
                  onClick={() => goToVisited(index)}
                  aria-current={current ? "step" : undefined}
                  aria-label={`Paso ${index + 1}: ${label}${visited && !current ? " (volver)" : ""}`}
                  className="group flex min-h-11 w-full flex-col justify-center gap-1.5 text-left disabled:cursor-default"
                >
                  <span className="h-1 overflow-hidden rounded-full bg-white/10">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ backgroundColor: current ? "var(--anc-vermilion)" : "rgba(255,255,255,.55)", transformOrigin: "left" }}
                      initial={false}
                      animate={{ scaleX: visited ? 1 : 0 }}
                      transition={stepTransition}
                    />
                  </span>
                  <span
                    className={`truncate text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                      current ? "text-white" : visited ? "text-neutral-300 group-hover:text-white" : "text-neutral-600"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <p className="mb-6 font-mono text-[11px] font-bold uppercase tracking-[.16em] text-[var(--anc-muted-text)]">
        Paso {step + 1} de {TOTAL_STEPS} · {STEP_LABELS[step]}
      </p>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="min-w-0 overflow-hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              variants={prefersReducedMotion ? undefined : slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={stepTransition}
            >
              {step === 0 ? (
                <div className="flex flex-col gap-5">
                  <h1 className="text-[clamp(1.9rem,7vw,2.6rem)] uppercase leading-[1] text-white">
                    Cuéntanos de tu evento
                  </h1>
                  <p className="text-sm text-neutral-400">
                    Solo lo esencial. Se guarda solo como borrador, así que puedes salir y seguir después.
                  </p>
                  <Field label="Nombre del evento">
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Fiesta ANC Verano"
                      autoFocus
                    />
                  </Field>
                  <Field label="Fecha y hora">
                    <Input type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
                  </Field>
                  <Field label="Lugar (opcional)">
                    <Input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Recinto, dirección" />
                  </Field>
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-[var(--anc-muted-text)]">Flyer (opcional)</p>
                    <ImageUpload defaultValue={imageUrl} onChange={setImageUrl} />
                  </div>

                  <details className="group rounded-2xl border border-white/10 bg-white/[.02] open:bg-white/[.03]">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-white">
                      <span>
                        Personalizar{" "}
                        <span className="font-normal text-neutral-400">· colores, logo, descripción y link</span>
                      </span>
                      <span aria-hidden="true" className="text-neutral-400 transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <div className="flex flex-col gap-6 border-t border-white/10 p-4">
                      <div className="flex flex-col gap-3">
                        <p className="text-sm text-neutral-400">
                          El color de tu página pública. Si ya tienes una marca, usa tu propio color.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          {EVENT_THEME_OPTIONS.map((option) => {
                            const style = EVENT_THEME_STYLES[option.value];
                            const selected = theme === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => setTheme(option.value)}
                                aria-pressed={selected}
                                className="relative flex h-20 flex-col justify-end overflow-hidden rounded-2xl p-3 text-left transition active:scale-[.97]"
                                style={{
                                  backgroundImage: `linear-gradient(135deg, ${style.from}, ${style.to})`,
                                  boxShadow: selected ? `0 0 0 3px ${style.from}, 0 0 22px ${style.from}66` : undefined,
                                }}
                              >
                                <span
                                  className="font-mono text-[10px] font-bold uppercase tracking-[.16em]"
                                  style={{ color: style.ink, opacity: 0.75 }}
                                >
                                  {selected ? "Elegido ✓" : "Elegir"}
                                </span>
                                <span className="text-base font-black leading-tight" style={{ color: style.ink }}>
                                  {option.label}
                                </span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setTheme("custom")}
                            aria-pressed={theme === "custom"}
                            className="relative col-span-2 flex h-16 items-center justify-between overflow-hidden rounded-2xl border border-dashed border-white/20 p-3 text-left transition active:scale-[.98]"
                            style={{
                              backgroundColor: isValidHex(accentColor) ? `${accentColor}22` : "transparent",
                              boxShadow: theme === "custom" ? `0 0 0 3px ${accentColor}` : undefined,
                            }}
                          >
                            <span className="text-base font-black leading-tight text-[#f5f4f1]">
                              {theme === "custom" ? "Elegido ✓ Personalizado" : "Personalizado"}
                            </span>
                            <span
                              className="h-8 w-8 shrink-0 rounded-full border-2 border-white/30"
                              style={{ backgroundColor: isValidHex(accentColor) ? accentColor : "#FF206E" }}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                        {theme === "custom" ? (
                          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3">
                            <input
                              type="color"
                              value={isValidHex(accentColor) ? accentColor : "#FF206E"}
                              onChange={(e) => setAccentColor(e.target.value)}
                              className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                              aria-label="Elegir color de marca"
                            />
                            <Input
                              value={accentColor}
                              onChange={(e) => setAccentColor(e.target.value)}
                              placeholder="#FF206E"
                              className="max-w-[10rem] font-mono uppercase"
                            />
                            {!isValidHex(accentColor) ? (
                              <p className="text-xs text-red-400">Escribe un hex válido (ej. #FF206E)</p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-col gap-2 border-t border-white/10 pt-5">
                        <p className="text-sm font-medium text-white">Tu logo</p>
                        <p className="text-sm text-neutral-400">
                          Si lo subes, tu página lo muestra en vez del logo de ANC — es tu marca, tu evento.
                        </p>
                        <ImageUpload variant="logo" defaultValue={organizerLogoUrl} onChange={setOrganizerLogoUrl} />
                      </div>

                      <Field label="Descripción">
                        <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
                      </Field>

                      <Field label="Link de tu evento">
                        <div className="flex items-center overflow-hidden rounded-xl border border-white/15 focus-within:border-[var(--anc-accent)]">
                          <span className="whitespace-nowrap bg-white/5 px-3 py-2 text-sm text-neutral-500">{SITE_HOST}/</span>
                          <input
                            value={customSlug}
                            onChange={(e) => setCustomSlug(slugify(e.target.value))}
                            placeholder={slugify(title) || "mi-fiesta"}
                            className="min-h-11 w-full bg-transparent px-2 py-2 text-base text-white outline-none sm:text-sm"
                          />
                        </div>
                        <p className="mt-1.5 text-xs text-neutral-500">
                          Déjalo vacío y usamos el nombre. Corto y fácil de decir en tu historia.
                        </p>
                      </Field>
                    </div>
                  </details>
                </div>
              ) : null}

              {step === 1 ? (
                <div className="flex flex-col gap-5">
                  <h1 className="text-[clamp(1.9rem,7vw,2.6rem)] uppercase leading-[1] text-white">
                    ¿Qué entradas vas a vender?
                  </h1>

                  {ticketTypes.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <h2 className="font-mono text-[11px] font-bold uppercase tracking-[.16em] text-neutral-400">
                        Entradas agregadas ({ticketTypes.length})
                      </h2>
                      <ul className="flex flex-col gap-3">
                        {ticketTypes.map((tt) => (
                          <TierSummary
                            key={tt.id}
                            tier={tt}
                            editing={editingTierId === tt.id}
                            confirming={confirmRemoveId === tt.id}
                            busy={saving}
                            onEdit={() => startEditTier(tt)}
                            onAskRemove={() => setConfirmRemoveId(tt.id)}
                            onCancelRemove={() => setConfirmRemoveId(null)}
                            onRemove={() => handleRemoveTier(tt)}
                          />
                        ))}
                      </ul>
                      <p className="text-sm text-neutral-400">
                        Cada entrada se puede editar: precio, cupo y fechas de venta.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <p className="text-sm text-neutral-400">
                        Elige una plantilla y la dejamos lista en un toque. Después puedes cambiar cualquier dato.
                      </p>
                      <div role="radiogroup" aria-label="Plantilla de entradas" className="flex flex-col gap-2">
                        {TICKET_TEMPLATES.map((t) => {
                          const selected = t.id === templateId;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setTemplateId(t.id)}
                              className={`rounded-2xl border p-4 text-left transition active:scale-[.99] ${
                                selected
                                  ? "border-[var(--anc-vermilion)]/70 bg-[var(--anc-vermilion)]/[.08]"
                                  : "border-white/10 bg-white/[.03] hover:border-white/25"
                              }`}
                            >
                              <span className="block text-base font-semibold text-[#f5f4f1]">{t.title}</span>
                              <span className="mt-0.5 block text-sm text-neutral-400">{t.blurb}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {selectedTemplate.needsPrice ? (
                          <Field label={templateId === "tandas" ? "Precio General ($)" : "Precio ($)"}>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              step="1"
                              placeholder="10000"
                              value={templatePrice}
                              onChange={(e) => setTemplatePrice(e.target.value)}
                            />
                          </Field>
                        ) : null}
                        <Field label={templateId === "tandas" ? "Cupo total" : "Cuántas entradas"}>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            step="1"
                            placeholder="300"
                            value={templateQty}
                            onChange={(e) => setTemplateQty(e.target.value)}
                          />
                        </Field>
                      </div>
                      <p className="text-xs text-neutral-500">
                        {selectedTemplate.needsPrice
                          ? "Tú recibes el 100% del precio. Quien compra paga además un 10% de cargo por servicio."
                          : "Cada persona deja su nombre, RUT o pasaporte y correo, y recibe su entrada con QR."}
                        {templateId === "tandas"
                          ? " Preventa 1 sale ~30% más barata y Preventa 2 ~15%; cada una abre cuando cierra la anterior."
                          : ""}
                      </p>
                      <div>
                        <Button variant="primary" disabled={saving} onClick={handleApplyTemplate}>
                          {saving ? "Creando…" : "Usar esta plantilla"}
                        </Button>
                      </div>
                    </div>
                  )}

                  <div ref={tierFormRef} className="scroll-mt-4">
                    {customOpen || editingTierId ? (
                      <div className="rounded-2xl border border-white/10 p-4">
                        <h2 className="mb-4 text-xl uppercase text-white">
                          {editingTierId ? "Editar entrada" : "Armar una entrada a mi manera"}
                        </h2>
                        <TierFields
                          idPrefix="wizard-tier"
                          value={tierDraft}
                          onChange={setTierDraft}
                          eventDateLocal={eventDate}
                        />
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant={editingTierId ? "primary" : "outline"}
                            disabled={saving || tierDraftIncomplete || !!tierDateError}
                            onClick={handleSubmitTier}
                          >
                            {saving ? "Guardando…" : editingTierId ? "Guardar cambios" : "+ Agregar entrada"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={saving}
                            onClick={() => {
                              resetTierForm();
                              setCustomOpen(false);
                            }}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button variant="outline" disabled={saving} onClick={() => setCustomOpen(true)}>
                        {ticketTypes.length > 0 ? "+ Agregar otra entrada" : "Prefiero armarla yo"}
                      </Button>
                    )}
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="flex flex-col gap-4">
                  <h1 className="text-[clamp(1.9rem,7vw,2.6rem)] uppercase leading-[1] text-white">
                    Revisa y publica
                  </h1>
                  <p className="text-sm text-neutral-400">
                    A la derecha (o abajo, en el celular) ves tu página tal como la verá quien compre.
                  </p>
                  <div className="rounded-2xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-5 text-sm text-neutral-300">
                    <p className="text-base font-semibold text-white">{title || "Sin nombre"}</p>
                    <p className="mt-1 text-[var(--anc-muted-text)]">
                      {eventDate ? new Date(eventDate).toLocaleString("es-CL") : "Sin fecha"}
                      {venue ? ` · ${venue}` : ""}
                    </p>
                    <p className="mt-3 text-[var(--anc-muted-text)]">
                      {ticketTypes.length > 0
                        ? `${ticketTypes.length} ${ticketTypes.length === 1 ? "entrada cargada" : "entradas cargadas"}`
                        : "Sin entradas todavía"}
                    </p>
                    {ticketTypes.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-2">
                        {ticketTypes.map((tt) => (
                          <li key={tt.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/10 p-3">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">{tt.name}</p>
                              <p className="text-neutral-400">
                                {tt.base_price === 0 ? "Gratis" : clp(tt.base_price)} · cupo {tt.quantity}
                              </p>
                              <p className="text-neutral-300">{tierDatesSummary(tt)}</p>
                            </div>
                            <Button
                              variant="outline"
                              disabled={saving}
                              aria-label={`Editar ${tt.name}`}
                              onClick={async () => {
                                await go(1);
                                startEditTier(tt);
                              }}
                            >
                              Editar
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  {reviewIssues.length > 0 ? (
                    <ul className="flex flex-col gap-2" aria-label="Pendientes antes de publicar">
                      {reviewIssues.map((issue) => (
                        <li
                          key={issue.id}
                          className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                            issue.blocking
                              ? "border-[var(--anc-vermilion)]/50 bg-[var(--anc-vermilion)]/10"
                              : "border-white/10 bg-white/[.03]"
                          }`}
                        >
                          <p className="text-sm text-neutral-100">
                            <span className="mr-1.5 font-mono text-[11px] font-bold uppercase tracking-[.14em] text-[var(--anc-vermilion)]">
                              {issue.blocking ? "Falta" : "Sugerencia"}
                            </span>
                            {issue.text}
                          </p>
                          {issue.href ? (
                            <Link
                              href={issue.href}
                              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-[var(--anc-vermilion)] px-5 text-sm font-semibold text-[var(--anc-ink)]"
                            >
                              {issue.label}
                            </Link>
                          ) : (
                            <Button
                              variant={issue.blocking ? "primary" : "outline"}
                              className="shrink-0"
                              disabled={saving}
                              onClick={() => go(issue.step!)}
                            >
                              {issue.label}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Button variant="primary" disabled={saving} onClick={() => handleFinish(true)}>
                      Crear y publicar
                    </Button>
                    <Button variant="outline" disabled={saving} onClick={() => handleFinish(false)}>
                      Guardar como borrador
                    </Button>
                  </div>
                  {blockingIssues.length > 0 ? (
                    <p className="text-xs text-[var(--anc-muted-text)]">
                      Puedes pulsar publicar igual: te diremos qué falta. Mientras tanto puedes guardar el borrador.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>

          {error ? (
            <p role="alert" className="mt-4 text-sm text-red-400">
              {error}
              {/Mercado Pago/.test(error) ? (
                <>
                  {" "}
                  <Link href="/dashboard/mercadopago/connect" className="font-semibold text-white underline underline-offset-4">
                    Conectar ahora
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}

          <div className="mt-8 flex items-center justify-between gap-3">
            {step === 0 ? (
              <Link
                href="/dashboard/events"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[var(--anc-accent-light)] hover:text-[var(--anc-accent-light)]"
              >
                Atrás
              </Link>
            ) : (
              <Button variant="outline" disabled={saving} onClick={goBack}>
                Atrás
              </Button>
            )}
            {step < TOTAL_STEPS - 1 ? (
              <Button
                variant="primary"
                disabled={saving || (step === 0 && !persistable)}
                onClick={goNext}
              >
                {saving ? "Guardando..." : "Siguiente"}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="lg:sticky lg:top-6">
          <LivePreview
            theme={theme}
            accentColor={accentColor}
            organizerLogoUrl={organizerLogoUrl}
            title={title}
            eventDate={eventDate}
            venue={venue}
            imageUrl={imageUrl}
            tiers={ticketTypes}
          />
        </div>
      </div>
    </div>
  );
}
