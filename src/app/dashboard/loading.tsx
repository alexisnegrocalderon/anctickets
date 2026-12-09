/** Inicio mientras cargan los datos: las mismas piezas de vidrio, vacías. */
export default function Loading() {
  const block = "lg animate-pulse rounded-[26px]";
  return (
    <div aria-busy="true" aria-label="Cargando inicio">
      <div className="grid gap-3.5 lg:grid-cols-[1.45fr_repeat(4,1fr)]">
        <div className="h-16 lg:h-[172px]" />
        <div className={`${block} h-[118px] lg:hidden`} />
        <div className="grid grid-cols-4 gap-2.5 lg:contents">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${block} h-[92px] !rounded-[22px] lg:h-[172px]`} />
          ))}
        </div>
      </div>
      <div className="mt-3.5 grid gap-3.5 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${block} h-56`} />
        ))}
      </div>
    </div>
  );
}
