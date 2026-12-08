"use client";

/**
 * Datos que se piden al comprar, a TODOS (con o sin cuenta de Google, de pago o
 * gratis). Lo mínimo a la vista: nombre y apellido, RUT y (sin cuenta) correo.
 * El WhatsApp y los datos de otra persona quedan a un toque. Con 2 o más
 * entradas se pide quién usa cada una: en la puerta el documento se compara con
 * el carné.
 */
import { useState } from "react";
import IdentityFields, {
  inputClass,
  labelClass,
  linkButtonClass,
  type IdentityErrors,
  type IdentityValues,
} from "@/components/identity-fields";
import { entryId } from "@/lib/guest-buyer";

export type BuyerValues = IdentityValues & {
  email: string;
  phone: string;
  /** Campo trampa: una persona nunca lo ve ni lo llena. */
  website: string;
};

export const EMPTY_BUYER: BuyerValues = { fullName: "", documentType: "rut", document: "", email: "", phone: "", website: "" };

export type BuyerErrors = IdentityErrors & { email?: string; phone?: string };

export type EntryRow = { ticketTypeId: string; seq: number; tierName: string };

const EMPTY: IdentityValues = { fullName: "", documentType: "rut", document: "" };

export default function CheckoutIdentityForm({
  buyer,
  buyerErrors,
  onBuyer,
  showEmail,
  entries,
  firstIsMe,
  onFirstIsMe,
  entryValues,
  entryErrors,
  onEntry,
  disabled = false,
}: {
  buyer: BuyerValues;
  buyerErrors: BuyerErrors;
  onBuyer: (next: BuyerValues) => void;
  /** Sin cuenta de Google hay que escribir el correo. */
  showEmail: boolean;
  entries: EntryRow[];
  firstIsMe: boolean;
  onFirstIsMe: (value: boolean) => void;
  entryValues: Record<string, IdentityValues>;
  entryErrors: Record<string, IdentityErrors>;
  onEntry: (id: string, next: IdentityValues) => void;
  disabled?: boolean;
}) {
  const setBuyer = (patch: Partial<BuyerValues>) => onBuyer({ ...buyer, ...patch });
  // El WhatsApp es opcional: queda escondido salvo que lo hayan escrito o tenga un error.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const showPhone = phoneOpen || buyer.phone.trim() !== "" || !!buyerErrors.phone;
  const single = entries.length === 1;

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="rounded-xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4" disabled={disabled}>
        <legend className="px-1 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--anc-yellow)]">
          Tus datos
        </legend>

        <IdentityFields idPrefix="buyer" values={buyer} errors={buyerErrors} onChange={(v) => setBuyer(v)} nameAutoComplete="name" />

        {showEmail ? (
          <div className="mt-3">
            <label htmlFor="buyer-email" className={labelClass}>Correo</label>
            <input
              id="buyer-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={buyer.email}
              onChange={(e) => setBuyer({ email: e.target.value })}
              aria-invalid={!!buyerErrors.email}
              aria-describedby={buyerErrors.email ? "buyer-email-err" : undefined}
              className={`mt-1.5 ${inputClass} ${buyerErrors.email ? "border-red-400" : "border-white/15"}`}
            />
            {buyerErrors.email ? (
              <p id="buyer-email-err" role="alert" className="mt-1 text-xs text-red-400">{buyerErrors.email}</p>
            ) : (
              <p className="mt-1 text-xs text-neutral-500">Aquí te enviamos tus entradas.</p>
            )}
          </div>
        ) : null}

        {showPhone ? (
          <div className="mt-3">
            <label htmlFor="buyer-phone" className={labelClass}>
              WhatsApp <span className="font-sans normal-case tracking-normal text-neutral-600">(opcional)</span>
            </label>
            <input
              id="buyer-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="9 1234 5678"
              value={buyer.phone}
              onChange={(e) => setBuyer({ phone: e.target.value })}
              aria-invalid={!!buyerErrors.phone}
              aria-describedby={buyerErrors.phone ? "buyer-phone-err" : undefined}
              className={`mt-1.5 ${inputClass} ${buyerErrors.phone ? "border-red-400" : "border-white/15"}`}
            />
            {buyerErrors.phone ? (
              <p id="buyer-phone-err" role="alert" className="mt-1 text-xs text-red-400">{buyerErrors.phone}</p>
            ) : null}
          </div>
        ) : (
          <button type="button" onClick={() => setPhoneOpen(true)} className={`${linkButtonClass} mt-1`}>
            + Agregar WhatsApp (opcional)
          </button>
        )}

        {/* Campo trampa para bots: fuera de la pantalla, sin foco y sin autocompletar. */}
        {showEmail ? (
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="buyer-website">No llenar este campo</label>
            <input id="buyer-website" tabIndex={-1} autoComplete="off" value={buyer.website} onChange={(e) => setBuyer({ website: e.target.value })} />
          </div>
        ) : null}

        <p className="mt-2 text-xs leading-5 text-neutral-500">
          {single
            ? "En la puerta se pedirá tu carné o pasaporte: debe coincidir con estos datos."
            : "Usaremos estos datos solo para emitir tus entradas."}
        </p>
      </fieldset>

      {/* Una sola entrada: se asume que la usa quien compra. Un toque abre los datos de otra persona. */}
      {single && firstIsMe ? (
        <button type="button" onClick={() => onFirstIsMe(false)} className={`${linkButtonClass} justify-center`}>
          ¿La usará otra persona?
        </button>
      ) : null}

      {entries.length >= 2 || (single && !firstIsMe) ? (
        <fieldset className="rounded-xl border border-[var(--anc-border)] bg-[var(--anc-surface)] p-4" disabled={disabled}>
          <legend className="px-1 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--anc-yellow)]">
            {single ? "Quién usa la entrada" : `Quién usa cada entrada (${entries.length})`}
          </legend>
          <p className="mb-3 text-xs leading-5 text-neutral-400">
            En la puerta se pedirá el carné o pasaporte de cada persona: debe coincidir con lo que pongas aquí.
          </p>

          <div className="flex flex-col gap-3">
            {entries.map((e, i) => {
              const key = entryId(e);
              const isFirst = i === 0;
              const mine = isFirst && firstIsMe;
              return (
                <div key={key} className="rounded-lg border border-white/10 p-3">
                  {!single ? (
                    <p className="text-sm font-semibold text-[var(--anc-text)]">
                      Entrada {i + 1} <span className="font-normal text-neutral-400">· {e.tierName}</span>
                    </p>
                  ) : null}

                  {isFirst ? (
                    <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-neutral-200">
                      <input
                        type="checkbox"
                        checked={firstIsMe}
                        onChange={(ev) => onFirstIsMe(ev.target.checked)}
                        className="h-5 w-5 accent-[var(--anc-accent)]"
                      />
                      La uso yo
                    </label>
                  ) : null}

                  {mine ? (
                    <p className="mt-1 text-xs text-neutral-400">
                      Con tus datos{buyer.fullName.trim() ? `: ${buyer.fullName.trim()}` : ""}
                      {buyer.document ? ` · ${buyer.document}` : ""}
                    </p>
                  ) : (
                    <div className="mt-2">
                      <IdentityFields
                        idPrefix={`entry-${i}`}
                        values={entryValues[key] ?? EMPTY}
                        errors={entryErrors[key] ?? {}}
                        onChange={(v) => onEntry(key, v)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
