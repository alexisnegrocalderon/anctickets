"use client";

/**
 * Comparte el link público del evento: abre el menú de compartir del celular
 * (WhatsApp, Instagram, etc.) y, si no existe, copia el link.
 */
import { useState, type ReactNode } from "react";

export default function ShareEventButton({
  slug,
  title,
  className = "",
  children,
  copiedLabel = "Link copiado ✓",
}: {
  slug: string;
  title: string;
  className?: string;
  /** Contenido del botón; mientras dice "copiado" se reemplaza por `copiedLabel`. */
  children: ReactNode;
  copiedLabel?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/${slug}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: `Entradas para ${title}`, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el link del evento:", url);
    }
  }

  return (
    <button type="button" onClick={share} className={className}>
      {copied ? <span role="status">{copiedLabel}</span> : children}
    </button>
  );
}
