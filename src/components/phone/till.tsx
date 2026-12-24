/**
 * La máquina con TIDO POS: cuerpo en CSS y una pantalla real de la app. De arriba
 * sale el voucher. La imagen cambia con el modo claro u oscuro del dispositivo.
 */
export default function Till({ label }: { label: string }) {
  return (
    <div className="till" role="img" aria-label={label}>
      <div className="till-paper" aria-hidden="true">
        <span>Pedido #0327</span>
        <b>2 x Mojito</b>
        <b>1 x Gin tonic</b>
      </div>
      <div className="till-body" aria-hidden="true">
        <div className="till-head">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M7 8.5a6 6 0 0 1 0 7M11 6a10 10 0 0 1 0 12M15 3.5a14 14 0 0 1 0 17" />
          </svg>
        </div>
        <picture>
          <source media="(prefers-color-scheme: light)" srcSet="/producto/caja-dia.webp" />
          { }
          <img src="/producto/caja.webp" alt="" width={720} height={1280} decoding="async" fetchPriority="high" />
        </picture>
      </div>
    </div>
  );
}
