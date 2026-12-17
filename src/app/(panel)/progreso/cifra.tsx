/** Cifra clave: rótulo de planilla, número protagonista en el cartel, unidad en mono y una línea de contexto. */
export function Cifra({
  etiqueta,
  valor,
  unidad,
  contexto,
  oscura = false,
  ancha = false,
}: {
  etiqueta: string;
  valor: string;
  unidad: string;
  contexto: string;
  /** La celda protagonista (una por pantalla). */
  oscura?: boolean;
  /** En móvil ocupa las dos columnas (la primera y la última del bento). */
  ancha?: boolean;
}) {
  return (
    <div
      className={`${ancha ? "col-span-2 sm:col-span-1" : ""} flex flex-col rounded-[var(--radius-tarjeta)] p-4 sm:p-5 ${
        oscura ? "bg-panel text-white" : "bg-superficie ring-1 ring-linea"
      }`}
    >
      <p className={`etiqueta ${oscura ? "text-white/55" : ""}`}>{etiqueta}</p>
      <p className="mt-auto pt-5 leading-none">
        <span className="cifra-display text-[2.75rem] sm:text-5xl">{valor}</span>
        {unidad && <span className={`ml-1.5 font-mono text-xs ${oscura ? "text-white/55" : "text-tenue"}`}>{unidad}</span>}
      </p>
      <p className={`mt-2 text-xs ${oscura ? "text-white/60" : "text-tenue"}`}>{contexto}</p>
    </div>
  );
}
