import Link from "next/link";

/** Enlace "Publica el tuyo" de la cartelera: lleva a la portada. */
export default function ProducerLink() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center font-bold text-white underline decoration-[var(--anc-accent)] decoration-2 underline-offset-4"
    >
      Publica el tuyo gratis
    </Link>
  );
}
