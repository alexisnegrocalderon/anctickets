"use client";

import { useRef, type PointerEvent } from "react";

/** El flyer como protagonista: entero, sin recortes, y se inclina hacia el dedo o el mouse como un afiche en la mano. */
export default function EventPoster({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null);

  function tilt(e: PointerEvent) {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    el.style.setProperty("--gx", `${x * 100}%`);
    el.style.setProperty("--gy", `${y * 100}%`);
    el.dataset.live = "";
  }

  function rest() {
    const el = ref.current;
    if (!el) return;
    for (const v of ["--rx", "--ry", "--gx", "--gy"]) el.style.removeProperty(v);
    delete el.dataset.live;
  }

  return (
    <div className="anc-poster-stage" onPointerMove={tilt} onPointerLeave={rest} onPointerUp={rest} onPointerCancel={rest}>
      <div ref={ref} className="anc-poster">
        {/* La misma imagen, difuminada detrás: es la luz que bota el afiche. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" aria-hidden="true" className="anc-poster-glow" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Flyer de ${title}`} fetchPriority="high" className="anc-poster-art" />
        <span aria-hidden="true" className="anc-poster-shine" />
      </div>
    </div>
  );
}
