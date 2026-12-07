import { Check } from "lucide-react";

/**
 * Planilla de una serie de ejemplo (decorativa, `aria-hidden`): lo que el entrenador anota en el gimnasio.
 * Es la pieza de producto de la portada y del panel de acceso, en el lenguaje de la app: rótulos mono,
 * cifras tabulares, la serie en curso marcada en naranja.
 *
 * Movimiento (una sola vez, nunca en bucle):
 * - `entrada="carga"`: al cargar la página (CSS `.entra`/`.entra-sello`), para el panel de acceso.
 * - `entrada="revela"`: al llegar a la pantalla, dentro de un `<Revela>` (`.rv`/`.rv-sello`/`.rv-trazo`).
 * Las filas suben con huecos que se acortan y, justo detrás de cada una, cae su ✓: se lee como
 * "series que se van tachando". La barra de volumen se dibuja al final.
 */
const SERIES = [
  { n: 1, kg: "52,5", reps: "8", hecha: true },
  { n: 2, kg: "52,5", reps: "8", hecha: true },
  { n: 3, kg: "52,5", reps: "7", hecha: true },
  { n: 4, kg: "52,5", reps: "", hecha: false },
];
/** Retraso de cada fila (ms): huecos que se acortan, para que el grupo se lea como una ola. */
const RETRASOS = [0, 70, 125, 170];

export function PlanillaEjemplo({ entrada, base = 0, className = "" }: { entrada: "carga" | "revela"; base?: number; className?: string }) {
  const carga = entrada === "carga";
  const fila = carga ? "entra" : "rv";
  const sello = carga ? "entra-sello" : "rv-sello";
  const retraso = (ms: number, y?: number): React.CSSProperties => {
    const prefijo = carga ? "--entra" : "--rv";
    const estilo: Record<string, string> = { [`${prefijo}-retraso`]: `${base + ms}ms` };
    if (y !== undefined) estilo[`${prefijo}-y`] = `${y}px`;
    return estilo as React.CSSProperties;
  };

  return (
    <div aria-hidden className={`overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-linea px-5 py-4">
        <div className="min-w-0">
          <p className="etiqueta">Bloque A · Pierna</p>
          <p className="titulo-display mt-1.5 truncate text-[1.75rem] leading-none">Sentadilla trasera</p>
        </div>
        <p className="cifra shrink-0 rounded-[var(--radius-chip)] bg-hueso px-2 py-1 text-xs text-grafito">4 × 6–8</p>
      </div>

      <div className="px-5 pt-3 pb-1">
        <div className="etiqueta grid grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-3 pb-2">
          <span>Serie</span>
          <span>Kg</span>
          <span>Reps</span>
          <span className="text-right">Hecha</span>
        </div>
        <ol className="divide-y divide-linea border-t border-linea">
          {SERIES.map((s, i) => (
            <li
              key={s.n}
              style={retraso(RETRASOS[i], 10)}
              className={`${fila} grid grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-3 py-2.5 ${s.hecha ? "" : "muesca -mx-5 bg-hueso/60 px-5"}`}
            >
              <span className="cifra text-sm text-tenue">{String(s.n).padStart(2, "0")}</span>
              <span className="cifra text-[1.05rem] text-tinta">{s.kg}</span>
              <span className={`cifra text-[1.05rem] ${s.reps ? "text-tinta" : "text-tenue"}`}>{s.reps || "6–8"}</span>
              {s.hecha ? (
                <span style={retraso(RETRASOS[i] + 140)} className={`${sello} ml-auto grid size-7 place-items-center rounded-[var(--radius-chip)] bg-tinta text-sobre-tinta`}>
                  <Check className="size-4" strokeWidth={2.5} />
                </span>
              ) : (
                <span className="ml-auto font-mono text-[0.625rem] font-semibold tracking-[0.06em] text-acento uppercase">Ahora</span>
              )}
            </li>
          ))}
        </ol>
      </div>

      <div className="border-t border-linea px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="etiqueta">Volumen de hoy</p>
          <p className="cifra text-xs text-exito">+7,5 kg vs. la última vez</p>
        </div>
        <p className="mt-2 leading-none">
          <span className="cifra-display text-[2.5rem]">1.207,5</span>
          <span className="ml-1.5 font-mono text-xs text-tenue">kg</span>
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-[1px] bg-hueso">
          {/* La barra se dibuja una vez, al final de la ola de filas. */}
          <div
            style={retraso(RETRASOS.at(-1)! + 180)}
            className={`h-full w-[76%] origin-left bg-tinta ${carga ? "entra-trazo" : "rv-trazo"}`}
          />
        </div>
      </div>
    </div>
  );
}
