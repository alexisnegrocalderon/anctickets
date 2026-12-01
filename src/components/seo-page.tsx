/**
 * Plantilla de las páginas temáticas de SEO. Abre con la respuesta corta (lo que citan Google y las IA),
 * sigue con secciones, preguntas frecuentes (también como datos estructurados) y enlaces a las demás.
 */
import Link from "next/link";
import JsonLd from "@/components/json-ld";
import Tico from "@/components/tico";
import type { Faq } from "@/lib/faqs";
import type { TicoPose } from "@/lib/tico";
import { SEO_PAGES } from "@/lib/seo-pages";
import { breadcrumbJsonLd, faqJsonLd, absoluteUrl, SITE_NAME } from "@/lib/seo";

export type SeoSection = { h2: string; paragraphs?: string[]; bullets?: string[]; steps?: string[] };

export default function SeoPage({
  path,
  breadcrumbName,
  eyebrow,
  h1,
  answer,
  sections,
  faqs,
  pose = "saluda",
  datePublished = "2026-12-01",
}: {
  path: string;
  breadcrumbName: string;
  eyebrow: string;
  h1: string;
  /** Respuesta directa en 1 a 3 frases: va arriba de todo. */
  answer: string;
  sections: SeoSection[];
  faqs: Faq[];
  pose?: TicoPose;
  datePublished?: string;
}) {
  const others = SEO_PAGES.filter((p) => p.path !== path);
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: h1,
    url: absoluteUrl(path),
    description: answer,
    inLanguage: "es-CL",
    datePublished,
    isPartOf: { "@id": absoluteUrl("/#website") },
    publisher: { "@type": "Organization", name: SITE_NAME },
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 text-[#f5f4f1] sm:py-16">
      <JsonLd
        data={[
          articleLd,
          faqJsonLd(faqs),
          breadcrumbJsonLd([
            { name: "Inicio", path: "/" },
            { name: "Productores", path: "/productores" },
            { name: breadcrumbName, path },
          ]),
        ]}
      />

      <nav aria-label="Ruta" className="font-mono text-xs uppercase tracking-[.12em] text-neutral-400">
        <Link href="/" className="hover:text-white">Inicio</Link>
        {" / "}
        <Link href="/productores" className="hover:text-white">Productores</Link>
      </nav>

      <div className="mt-6 flex items-end gap-3">
        <Tico pose={pose} width={72} priority />
        <p className="font-mono text-xs font-black uppercase tracking-[.2em] text-[var(--anc-vermilion)]">{eyebrow}</p>
      </div>
      <h1 className="mt-3 text-[clamp(2rem,6vw,3.4rem)] font-black uppercase leading-[1.02] tracking-tight">{h1}</h1>

      <p className="glass mt-6 rounded-2xl px-5 py-4 text-lg leading-8 text-white" style={{ ["--gr" as string]: "20px" }}>
        {answer}
      </p>

      <div className="mt-6">
        <Link href="/login?next=/dashboard/events" className="neon neon--lg">
          Crear mi evento gratis
        </Link>
        <p className="mt-2 text-sm text-neutral-400">Entras con tu cuenta de Google. Sin tarjeta de crédito.</p>
      </div>

      <div className="mt-12 flex flex-col gap-10 text-[16px] leading-7 text-neutral-300">
        {sections.map((s) => (
          <section key={s.h2}>
            <h2 className="text-2xl font-bold text-[#f5f4f1]">{s.h2}</h2>
            {s.paragraphs?.map((p) => (
              <p key={p} className="mt-3">{p}</p>
            ))}
            {s.bullets ? (
              <ul className="mt-3 list-disc space-y-2 pl-5">
                {s.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>
            ) : null}
            {s.steps ? (
              <ol className="mt-3 list-decimal space-y-2 pl-5">
                {s.steps.map((b) => <li key={b}>{b}</li>)}
              </ol>
            ) : null}
          </section>
        ))}

        <section>
          <h2 className="text-2xl font-bold text-[#f5f4f1]">Preguntas frecuentes</h2>
          <div className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
            {faqs.map((f) => (
              <div key={f.q} className="px-5 py-4">
                <h3 className="text-lg font-bold text-white">{f.q}</h3>
                <p className="mt-2">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#f5f4f1]">Sigue leyendo</h2>
          <ul className="mt-3 space-y-2">
            {others.map((p) => (
              <li key={p.path}>
                <Link href={p.path} className="font-semibold text-white underline decoration-[var(--anc-vermilion)] decoration-2 underline-offset-4">
                  {p.label}
                </Link>
                <span className="text-neutral-400"> — {p.summary}</span>
              </li>
            ))}
            <li>
              <Link href="/productores" className="font-semibold text-white underline decoration-[var(--anc-vermilion)] decoration-2 underline-offset-4">
                Todo lo que incluye ANC Tickets
              </Link>
            </li>
          </ul>
        </section>

        <p className="text-sm text-neutral-500">
          ANC Tickets opera hoy en Chile y cobra en pesos chilenos. El cargo de servicio del 10% lo paga quien compra la entrada.
        </p>
      </div>
    </main>
  );
}
