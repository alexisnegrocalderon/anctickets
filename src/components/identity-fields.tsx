"use client";

/**
 * Nombre y apellido (una sola casilla) y documento: RUT con puntos y guion
 * automáticos y dígito verificador, o pasaporte (un enlace chico lo activa).
 * Se usa para quien compra y para cada asistente: en la puerta ese documento se
 * compara con el carné.
 */
import { formatRut, isValidRut, normalizePassport, type DocumentType } from "@/lib/guest-buyer";

export type IdentityValues = {
  /** "Nombre y apellido" en una sola casilla (al menos dos palabras). */
  fullName: string;
  documentType: DocumentType;
  document: string;
};

export type IdentityField = "fullName" | "document";
export type IdentityErrors = Partial<Record<IdentityField, string>>;

export const EMPTY_IDENTITY: IdentityValues = { fullName: "", documentType: "rut", document: "" };

export const inputClass =
  "w-full min-w-0 rounded-lg border bg-transparent px-3 py-3 text-base text-[var(--anc-text)] placeholder:text-[var(--anc-muted-text)] focus:border-[var(--anc-accent)] focus:outline-none sm:text-sm";
export const labelClass = "font-mono text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500";
export const linkButtonClass =
  "inline-flex min-h-11 items-center text-xs font-semibold text-[var(--anc-accent-light)] underline underline-offset-2";

export default function IdentityFields({
  values,
  errors,
  onChange,
  idPrefix,
  nameAutoComplete = "off",
}: {
  values: IdentityValues;
  errors: IdentityErrors;
  onChange: (next: IdentityValues) => void;
  /** Prefijo de los id de los campos (único por bloque, también sirve para llevar el foco al error). */
  idPrefix: string;
  /** "name" para quien compra (el celular lo autocompleta); "off" para otra persona. */
  nameAutoComplete?: "name" | "off";
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const set = (patch: Partial<IdentityValues>) => onChange({ ...values, ...patch });
  const border = (f: IdentityField) => (errors[f] ? "border-red-400" : "border-white/15");

  const isRut = values.documentType === "rut";
  const docOk = isRut ? isValidRut(values.document) : normalizePassport(values.document) !== null;

  const err = (f: IdentityField) =>
    errors[f] ? (
      <p id={id(`${f}-err`)} role="alert" className="mt-1 text-xs text-red-400">
        {errors[f]}
      </p>
    ) : null;

  return (
    <div>
      <div>
        <label htmlFor={id("fullName")} className={labelClass}>Nombre y apellido</label>
        <input
          id={id("fullName")}
          autoComplete={nameAutoComplete}
          autoCapitalize="words"
          value={values.fullName}
          onChange={(e) => set({ fullName: e.target.value })}
          aria-invalid={!!errors.fullName}
          aria-describedby={errors.fullName ? id("fullName-err") : undefined}
          className={`mt-1.5 ${inputClass} ${border("fullName")}`}
        />
        {err("fullName")}
      </div>

      <div className="mt-3">
        <label htmlFor={id("document")} className={labelClass}>{isRut ? "RUT" : "Pasaporte"}</label>
        <div className="relative mt-1.5">
          <input
            id={id("document")}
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
          {values.document.trim() && docOk ? (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400" aria-label={isRut ? "RUT válido" : "Pasaporte válido"}>
              ✓
            </span>
          ) : null}
        </div>
        {err("document")}
        <button
          type="button"
          onClick={() => set({ documentType: isRut ? "passport" : "rut", document: "" })}
          className={linkButtonClass}
        >
          {isRut ? "¿No tienes RUT? Usa pasaporte" : "Usar RUT"}
        </button>
      </div>
    </div>
  );
}
