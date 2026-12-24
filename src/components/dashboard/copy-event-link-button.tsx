"use client";

/** TIDO dashboard: copia el link público del evento al portapapeles. */
import { useState } from "react";

const buttonBase =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap min-h-11 rounded-[18px] border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:border-[var(--anc-accent-light)] hover:text-[var(--anc-accent-light)]";

export default function CopyEventLinkButton({
  slug,
  className = "",
}: {
  slug: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    const url = `${window.location.origin}/${slug}`;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el link del evento:", url);
    }
  }

  return (
    <button type="button" onClick={handleCopy} className={`${buttonBase} ${className}`}>
      {copied ? "Copiado ✓" : "Copiar link"}
    </button>
  );
}
