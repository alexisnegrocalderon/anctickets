"use client";

import { useState } from "react";
import { FAQS } from "@/lib/faqs";


export default function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="glass divide-y divide-white/10 overflow-hidden px-4 sm:px-7" style={{ ["--gr" as string]: "28px" }} data-glow>
      {FAQS.map((item, index) => {
        const isOpen = open === index;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : index)}
              aria-expanded={isOpen}
              className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
            >
              <span className="text-lg font-bold text-white sm:text-xl">{item.q}</span>
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 text-lg text-[var(--anc-vermilion)] transition-transform duration-200"
                style={{ transform: isOpen ? "rotate(45deg)" : "none" }}
              >
                +
              </span>
            </button>
            <div
              className="grid overflow-hidden transition-[grid-template-rows] duration-500 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
            >
              <div className="min-h-0">
                <p className="max-w-[62ch] pb-6 text-base leading-7 text-[var(--anc-muted-text)]">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
