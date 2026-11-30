"use client";

/**
 * Nombre, apellido y documento (RUT con puntos y guion automáticos y dígito
 * verificador, o pasaporte). Se usa para quien compra y para cada asistente: en
 * la puerta ese documento se compara con el carné.
 */
import { useId } from "react";
import { formatRut, isValidRut, normalizePassport, type DocumentType } from "@/lib/guest-buyer";

export type IdentityValues = {
  firstName: string;
  lastName: string;
  documentType: DocumentType;
  document: string;
};

export type IdentityField = "firstName" | "lastName" | "document";
export type IdentityErrors = Partial<Record<IdentityField, string>>;

export const EMPTY_IDENTITY: IdentityValues = { firstName: "", lastName: "", documentType: "rut", document: "" };

export const inputClass =
  "w-full min-w-0 rounded-lg border bg-transparent px-3 py-2.5 text-sm text-[#f5f4f1] placeholder:text-neutral-600 focus:border-[var(--anc-accent)] focus:outline-none";
export const labelClass = "font-mono text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500";

export default function IdentityFields({
  values,
  errors,
  onChange,
  idPrefix,
  hint = true,
}: {
  values: IdentityValues;
  errors: IdentityErrors;
  onChange: (next: IdentityValues) => void;
  /** Prefijo de los id de los campos (único por bloque, también sirve para llevar el foco al error). */
  idPrefix: string;
  hint?: boolean;
}) {
  const uid = useId();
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
    <div data-uid={uid}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("firstName")} className={labelClass}>Nombre</label>
          <input
            id={id("firstName")}
            autoComplete="off"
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
            autoComplete="off"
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
          <label htmlFor={id("document")} className={labelClass}>{isRut ? "RUT" : "Pasaporte"}</label>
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
        {hint && !errors.document ? (
          <p className="mt-1 text-xs text-neutral-500">
            {isRut ? "Lo escribes sin puntos ni guion y se ordena solo." : "Solo si no tiene RUT chileno."}
          </p>
        ) : null}
      </div>
    </div>
  );
}
