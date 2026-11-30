"use client";

import { useState } from "react";
import ActionForm from "@/components/dashboard/action-form";
import { CHECKOUT_MODE_INFO, type CheckoutMode } from "@/lib/guest-checkout";
import { saveCheckoutMode } from "./actions";

const ORDER: CheckoutMode[] = ["login", "guest"];

export default function CheckoutModeForm({ initial }: { initial: CheckoutMode }) {
  const [value, setValue] = useState<CheckoutMode>(initial);
  return (
    <ActionForm
      className="mt-4 flex flex-col gap-3"
      submitLabel="Guardar elección"
      submitClassName="self-start"
      action={async (prev, formData) => saveCheckoutMode(prev, formData)}
    >
      <fieldset className="grid grid-cols-1 gap-3">
        <legend className="sr-only">Cómo compra tu público</legend>
        {ORDER.map((mode) => {
          const info = CHECKOUT_MODE_INFO[mode];
          const selected = value === mode;
          return (
            <label
              key={mode}
              className={`flex cursor-pointer flex-col gap-3 rounded-xl border p-4 text-sm text-white transition ${
                selected ? "border-[var(--anc-accent)] bg-white/[.06]" : "border-white/15 hover:border-white/30"
              }`}
            >
              <span className="flex items-start gap-3">
                <input
                  type="radio"
                  name="checkout_mode"
                  value={mode}
                  checked={selected}
                  onChange={() => setValue(mode)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--anc-accent)]"
                />
                <span className="min-w-0">
                  <span className="block text-base font-bold">{info.title}</span>
                  <span className="block text-xs text-neutral-400">{info.summary}</span>
                </span>
              </span>

              <span className="block">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[.16em] text-emerald-400">A favor</span>
                <ul className="mt-1.5 flex flex-col gap-1.5 text-xs leading-5 text-neutral-200">
                  {info.pros.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden="true" className="text-emerald-400">✓</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </span>

              <span className="block">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[.16em] text-amber-300">Ten en cuenta</span>
                <ul className="mt-1.5 flex flex-col gap-1.5 text-xs leading-5 text-neutral-300">
                  {info.cons.map((c) => (
                    <li key={c} className="flex gap-2">
                      <span aria-hidden="true" className="text-amber-300">!</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </span>
            </label>
          );
        })}
      </fieldset>
    </ActionForm>
  );
}
