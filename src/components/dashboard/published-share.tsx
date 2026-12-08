"use client";

/**
 * ANC dashboard: pantalla de "tu evento está en vivo". Deja a mano lo que sigue:
 * el link para copiar o compartir (WhatsApp o el menú del celular), la imagen
 * lista para una historia de Instagram y el botón para ver la página como la
 * verá el público.
 */
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Tico from "@/components/tico";

const pill =
  "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:border-[var(--anc-accent-light)] hover:text-[var(--anc-accent-light)] active:scale-[.98]";

const subscribeNothing = () => () => {};

export default function PublishedShare({ slug, title, host }: { slug: string; title: string; host: string }) {
  const [copied, setCopied] = useState(false);
  // Solo el navegador sabe si puede abrir el menú de compartir; en el servidor se asume que no.
  const canShare = useSyncExternalStore(
    subscribeNothing,
    () => typeof navigator.share === "function",
    () => false,
  );

  const url = () => `${window.location.origin}/${slug}`;

  async function copy() {
    const link = url();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el link del evento:", link);
    }
  }

  async function share() {
    try {
      await navigator.share({ title, text: `Entradas para ${title}`, url: url() });
    } catch {
      // La persona cerró el menú de compartir: no es un error.
    }
  }

  function whatsapp() {
    const text = encodeURIComponent(`${title}: compra tus entradas aquí ${url()}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div role="status" className="mb-6 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4">
      <div className="flex items-center gap-3">
        <Tico pose="celebra" width={96} motion="pop" className="shrink-0" />
        <div className="min-w-0">
          <p className="font-display text-2xl uppercase leading-none text-white">¡Tu evento está en vivo!</p>
          <p className="mt-1 text-sm text-emerald-100/90">Compártelo ahora para empezar a vender.</p>
        </div>
      </div>

      <p className="mt-4 break-all rounded-xl border border-white/15 bg-black/20 px-3.5 py-2.5 font-mono text-sm text-white">
        {host}/{slug}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={pill}>
          {copied ? "Copiado ✓" : "Copiar link"}
        </button>
        <button type="button" onClick={whatsapp} className={pill}>
          WhatsApp
        </button>
        {canShare ? (
          <button type="button" onClick={share} className={pill}>
            Compartir…
          </button>
        ) : null}
        <a href={`/api/events/${slug}/story`} download={`${slug}-historia.png`} className={pill}>
          Imagen para historia
        </a>
        <Link href={`/${slug}`} target="_blank" className={pill}>
          Ver mi página
        </Link>
      </div>
      <p className="mt-3 text-xs text-emerald-100/70">
        La imagen para historia sale con tu flyer, la fecha y el link. Súbela a Instagram y pega el link como sticker.
      </p>
    </div>
  );
}
