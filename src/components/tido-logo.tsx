/** El isotipo y el logo de TIDO, dibujados. El trazo sigue al texto y las barras al acento. */
import {
  TIDO_BARS,
  TIDO_BARS_SMALL,
  TIDO_LETTERS,
  TIDO_LETTERS_CAP,
  TIDO_LETTERS_WIDTH,
  TIDO_PAPER,
  TIDO_PAPER_SMALL,
} from "@/lib/tido";

export function TidoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  const small = size < 40;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={`tido-mark ${className}`}>
      <path
        d={small ? TIDO_PAPER_SMALL : TIDO_PAPER}
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 10 : 8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={small ? TIDO_BARS_SMALL : TIDO_BARS} fill="var(--anc-at)" stroke="var(--anc-at)" strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
}

/** Isotipo + TIDO y, si se pide, el producto debajo. `size` es el alto del isotipo. */
export default function TidoLogo({ size = 30, product, className = "" }: { size?: number; product?: string; className?: string }) {
  const cap = size * (product ? 0.42 : 0.5);
  return (
    <span className={`inline-flex items-center gap-[0.35em] ${className}`}>
      <TidoMark size={size} className="shrink-0" />
      <span className="flex flex-col items-start">
        <svg
          viewBox={`0 -${TIDO_LETTERS_CAP + 12} ${TIDO_LETTERS_WIDTH} ${TIDO_LETTERS_CAP + 24}`}
          height={cap * 1.035}
          width={(cap * 1.035 * TIDO_LETTERS_WIDTH) / (TIDO_LETTERS_CAP + 24)}
          aria-hidden="true"
        >
          <path d={TIDO_LETTERS} fill="currentColor" />
        </svg>
        {product ? (
          <span className="font-bold leading-none text-[var(--anc-at)]" style={{ fontSize: size * 0.36, marginTop: size * 0.1 }}>
            {product}
          </span>
        ) : null}
      </span>
    </span>
  );
}
