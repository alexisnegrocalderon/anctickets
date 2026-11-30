"use client";

/**
 * Datos de quien compra sin cuenta: nombre, apellido, RUT (con puntos y guion
 * automáticos y dígito verificador) o pasaporte, correo y WhatsApp (opcional).
 * Componente controlado: el formulario de compra guarda los valores y las
 * validaciones; aquí solo se dibuja y se da formato mientras se escribe.
 */
import { useId } from "react";
import { formatRut, isValidRut, normalizePassport, type DocumentType, type GuestField } from "@/lib/guest-buyer";

export type GuestValues = {
  firstName: string;
  lastName: string;
  documentType: DocumentType;
  document: string;
  email: string;
  phone: string;
  /** Campo trampa: una persona nunca lo ve ni lo llena. */
  website: string;
};

export const EMPTY_GUEST: GuestValues = {
  firstName: "",
  lastName: "",
  documentType: "rut",
  document: "",
  email: "",
  phone: "",
  website: "",
};

export type GuestErrors = Partial<Record<GuestField, string>>;

const inputClass =
  "w-full min-w-0 rounded-lg border bg-transparent px-3 py-2.5 text-sm text-[#f5f4f1] placeholder:text-neutral-600 focus:border-[var(--anc-accent)] focus:outline-none";
const labelClass = "font-mono text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500";

export default function GuestBuyerFields({
  values,
  errors,
  onChange,
  disabled = false,
}: {
  values: GuestValues;
  errors: GuestErrors;
  onChange: (next: GuestValues) => void;
  disabled?: boolean;
}) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const set = (patch: Partial<GuestValues>) => onChange({ ...values, ...patch });
  const border = (field: GuestField) => (errors[field] ? "border-red-400" : "border-white/15");

  const isRut = values.documentType === "rut";
  const docFilled = values.document.trim().length > 0;
  const docOk = isRut ? isValidRut(values.document) : normalizePassport(values.document) !== null;

  // Función (no componente) para no crear un componente nuevo en cada render.
  const err = (field: GuestField) =>
    errors[field] ? (
      <p id={id(`${field}-err`)} role="alert" className="mt-1 text-xs text-red-400">
        {errors[field]}
      </p>
    ) : null;

  return (
    <fieldset className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4" disabled={disabled}>
      <legend className="px-1 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--anc-yellow)]">
        Tus datos para la entrada
      </legend>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("firstName")} className={labelClass}>Nombre</label>
          <input
            id={id("firstName")}
            name="firstName"
            autoComplete="given-name"
            value={values.firstName}
            onChange={(e) => set({ firstName: e.target.value })}
            aria-invalid={!!errors.firstName}
            aria-describedby={errors.firstName ? id("firstName-err") : undefined}
            className={`mt-1.5 ${inputClass} ${border("firstName")}`}
          />
          {err("firstName")}
        </div>
        <div>
          <label htmlFor={id("lastName")} className={labelClass}>Apellido</label>
          <input
            id={id("lastName")}
            name="lastName"
            autoComplete="family-name"
            value={values.lastName}
            onChange={(e) => set({ lastName: e.target.value })}
            aria-invalid={!!errors.lastName}
            aria-describedby={errors.lastName ? id("lastName-err") : undefined}
            className={`mt-1.5 ${inputClass} ${border("lastName")}`}
          />
          {err("lastName")}
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id("document")} className={labelClass}>
            {isRut ? "RUT" : "Pasaporte"}
          </label>
          <div role="radiogroup" aria-label="Tipo de documento" className="flex rounded-full border border-white/15 p-0.5 text-xs font-bold">
            {(["rut", "passport"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={values.documentType === t}
                onClick={() => set({ documentType: t, document: "" })}
                className={`min-h-9 rounded-full px-3 transition ${
                  values.documentType === t ? "bg-[var(--anc-yellow)] text-[#1d1d1d]" : "text-neutral-300"
                }`}
              >
                {t === "rut" ? "RUT" : "Pasaporte"}
              </button>
            ))}
          </div>
        </div>
        <div className="relative mt-1.5">
          <input
            id={id("document")}
            name="document"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            maxLength={isRut ? 12 : 20}
            placeholder={isRut ? "12.345.678-5" : "AB123456"}
            value={values.document}
            onChange={(e) =>
              set({ document: isRut ? formatRut(e.target.value) : e.target.value.toUpperCase().replace(/[^A-Z0-9 .-]/g, "") })
            }
            aria-invalid={!!errors.document}
            aria-describedby={errors.document ? id("document-err") : undefined}
            className={`${inputClass} pr-10 font-mono ${border("document")}`}
          />
          {docFilled && docOk ? (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400" aria-label={isRut ? "RUT válido" : "Pasaporte válido"}>
              ✓
            </span>
          ) : null}
        </div>
        {err("document")}
        {!errors.document ? (
          <p className="mt-1 text-xs text-neutral-500">
            {isRut ? "Lo escribes sin puntos ni guion y se ordena solo." : "Solo si eres extranjero y no tienes RUT."}
          </p>
        ) : null}
      </div>

      <div className="mt-3">
        <label htmlFor={id("email")} className={labelClass}>Correo</label>
        <input
          id={id("email")}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={values.email}
          onChange={(e) => set({ email: e.target.value })}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? id("email-err") : undefined}
          className={`mt-1.5 ${inputClass} ${border("email")}`}
        />
        {err("email")}
        {!errors.email ? <p className="mt-1 text-xs text-neutral-500">Aquí te enviamos tus entradas. Revísalo bien.</p> : null}
      </div>

      <div className="mt-3">
        <label htmlFor={id("phone")} className={labelClass}>
          WhatsApp <span className="font-sans normal-case tracking-normal text-neutral-600">(opcional)</span>
        </label>
        <input
          id={id("phone")}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="9 1234 5678"
          value={values.phone}
          onChange={(e) => set({ phone: e.target.value })}
          aria-invalid={!!errors.phone}
          aria-describedby={errors.phone ? id("phone-err") : undefined}
          className={`mt-1.5 ${inputClass} ${border("phone")}`}
        />
        {err("phone")}
      </div>

      {/* Campo trampa para bots: fuera de la pantalla, sin foco y sin autocompletar. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor={id("website")}>No llenar este campo</label>
        <input
          id={id("website")}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => set({ website: e.target.value })}
        />
      </div>

      <p className="mt-3 text-xs leading-5 text-neutral-500">
        Usamos tus datos solo para emitir tu entrada y para que la productora pueda identificarte en el acceso.
      </p>
    </fieldset>
  );
}
