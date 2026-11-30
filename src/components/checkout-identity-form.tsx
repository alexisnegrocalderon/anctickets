"use client";

/**
 * Datos que se piden al comprar, a TODOS (con o sin cuenta de Google, de pago o
 * gratis): los de quien compra y los de quien usa cada entrada. En la puerta el
 * escáner muestra el documento para compararlo con el carné.
 */
import IdentityFields, { inputClass, labelClass, type IdentityErrors, type IdentityValues } from "@/components/identity-fields";
import { entryId, type DocumentType } from "@/lib/guest-buyer";

export type BuyerValues = IdentityValues & {
  email: string;
  phone: string;
  /** Campo trampa: una persona nunca lo ve ni lo llena. */
  website: string;
};

export const EMPTY_BUYER: BuyerValues = { firstName: "", lastName: "", documentType: "rut", document: "", email: "", phone: "", website: "" };

export type BuyerErrors = IdentityErrors & { email?: string; phone?: string };

export type EntryRow = { ticketTypeId: string; seq: number; tierName: string };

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
  const emptyId: IdentityValues = { firstName: "", lastName: "", documentType: "rut" as DocumentType, document: "" };

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4" disabled={disabled}>
        <legend className="px-1 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--anc-yellow)]">
          Tus datos
        </legend>

        <IdentityFields
          idPrefix="buyer"
          values={buyer}
          errors={buyerErrors}
          onChange={(v) => setBuyer(v)}
        />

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
              <p className="mt-1 text-xs text-neutral-500">Aquí te enviamos tus entradas. Revísalo bien.</p>
            )}
          </div>
        ) : null}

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

        {/* Campo trampa para bots: fuera de la pantalla, sin foco y sin autocompletar. */}
        {showEmail ? (
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="buyer-website">No llenar este campo</label>
            <input id="buyer-website" tabIndex={-1} autoComplete="off" value={buyer.website} onChange={(e) => setBuyer({ website: e.target.value })} />
          </div>
        ) : null}
      </fieldset>

      <fieldset className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4" disabled={disabled}>
        <legend className="px-1 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--anc-yellow)]">
          {entries.length === 1 ? "Quién usa la entrada" : `Quién usa cada entrada (${entries.length})`}
        </legend>
        <p className="mb-3 text-xs leading-5 text-neutral-400">
          En la puerta se pedirá el carné o pasaporte: debe coincidir con el documento que pongas aquí.
        </p>

        <div className="flex flex-col gap-3">
          {entries.map((e, i) => {
            const key = entryId(e);
            const isFirst = i === 0;
            const mine = isFirst && firstIsMe;
            return (
              <div key={key} className="rounded-lg border border-white/10 p-3">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-[#f5f4f1]">
                  <span>
                    Entrada {i + 1} <span className="font-normal text-neutral-400">· {e.tierName}</span>
                  </span>
                </p>

                {isFirst ? (
                  <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-neutral-200">
                    <input
                      type="checkbox"
                      checked={firstIsMe}
                      onChange={(ev) => onFirstIsMe(ev.target.checked)}
                      className="h-4 w-4 accent-[var(--anc-accent)]"
                    />
                    La uso yo
                  </label>
                ) : null}

                {mine ? (
                  <p className="mt-1 text-xs text-neutral-400">
                    Con tus datos{buyer.firstName || buyer.lastName ? `: ${[buyer.firstName, buyer.lastName].filter(Boolean).join(" ")}` : ""}
                    {buyer.document ? ` · ${buyer.document}` : ""}
                  </p>
                ) : (
                  <div className="mt-2">
                    <IdentityFields
                      idPrefix={`entry-${i}`}
                      values={entryValues[key] ?? emptyId}
                      errors={entryErrors[key] ?? {}}
                      onChange={(v) => onEntry(key, v)}
                      hint={false}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-3 text-xs leading-5 text-neutral-500">
          Usamos estos datos solo para emitir las entradas y para que la productora pueda identificar a cada persona en el acceso.
        </p>
      </fieldset>
    </div>
  );
}
