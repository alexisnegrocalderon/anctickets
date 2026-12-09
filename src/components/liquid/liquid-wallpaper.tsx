import type { CSSProperties } from "react";

/**
 * Fondo de color del diseño Liquid Glass (ver panel-theme.css, .anc-liquid-wall).
 * Capa fija detrás de todo. Con `photo`, el fondo sale de esa imagen difuminada
 * (la compra usa el afiche del evento); sin ella, el degradado de la marca.
 */
export default function LiquidWallpaper({ photo }: { photo?: string | null }) {
  const style = photo ? ({ "--lg-photo": `url(${JSON.stringify(photo)})` } as CSSProperties) : undefined;
  return <div aria-hidden="true" className="anc-liquid-wall" data-photo={photo ? "" : undefined} style={style} />;
}
