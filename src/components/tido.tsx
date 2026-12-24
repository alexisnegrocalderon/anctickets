/**
 * Tido, el acompañante de TIDO: el logo con los ojos abiertos. Decorativo por
 * defecto (aria-hidden): quien use un lector de pantalla no oye "imagen" en cada
 * pantalla. Pásale `alt` solo cuando diga algo que no esté ya escrito en la página.
 *
 * Toma los colores del lugar donde va: el trazo sigue al texto y los ojos al acento.
 * `motion`: "calm" = respira y pestañea; "pop" = aparece con un saltito; "none" = fijo.
 * Todo se apaga con prefers-reduced-motion (ver brand.css).
 */
import { TIDO_EYES, TIDO_PAPER, TIDO_SHEET, type TidoMood } from "@/lib/tido";

export default function Tido({
  mood = "atento",
  width = 96,
  motion = "calm",
  sheet = false,
  alt,
  className = "",
}: {
  mood?: TidoMood;
  /** Ancho en px (es cuadrado). */
  width?: number;
  motion?: "calm" | "pop" | "none";
  /** Hoja rellena: para ponerlo sobre una foto. */
  sheet?: boolean;
  alt?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={width}
      height={width}
      role={alt ? "img" : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      data-mood={mood}
      data-motion={motion === "none" ? undefined : motion}
      className={`tido ${className}`}
    >
      {sheet ? <path d={TIDO_SHEET} className="tido-sheet" /> : null}
      <path d={TIDO_PAPER} className="tido-ink" />
      <g className="tido-eyes">
        {TIDO_EYES[mood].map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
