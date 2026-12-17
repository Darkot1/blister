import type { EjercicioDeSesion } from "@/lib/entrenamiento/sesiones";
import type { Registro } from "./use-registro";

/** Marcador pegado arriba: en el gimnasio siempre se ve cuánto falta y si todo quedó guardado. */
export function Marcador({
  ejercicios,
  registro,
  actual,
  cerrada,
  barra,
}: {
  ejercicios: EjercicioDeSesion[];
  registro: Registro;
  actual: string | null;
  cerrada: boolean;
  barra?: React.ReactNode;
}) {
  const { valor, guardando, fallidas } = registro;
  const total = ejercicios.reduce((t, e) => t + e.series.length, 0);
  const hechas = ejercicios.reduce((t, e) => t + e.series.filter((s) => valor(s).completada).length, 0);
  const estadoGuardado = guardando.size
    ? { texto: "Guardando…", marca: "bg-tenue animate-pulse motion-reduce:animate-none", clase: "text-tenue" }
    : fallidas.size
      ? { texto: `${fallidas.size} sin guardar`, marca: "bg-peligro", clase: "font-semibold text-peligro" }
      : cerrada
        ? null
        : { texto: "Guardado", marca: "bg-exito", clase: "text-tenue" };

  return (
    <div className="sticky top-[var(--alto-cabecera)] z-20 -mx-4 border-b border-linea bg-fondo/95 px-4 pt-3 pb-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:px-0">
      {barra && <div className="mb-3 border-b border-linea pb-3">{barra}</div>}
      <div role="status" aria-live="polite" className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2 leading-none">
          <span className="cifra-display text-[2rem]">{hechas}</span>
          <span className="cifra text-sm text-tenue">/ {total}</span>
          <span className="etiqueta">{total === 1 ? "serie" : "series"}</span>
        </p>
        {estadoGuardado && (
          <p className={`flex items-center gap-1.5 font-mono text-xs tracking-[0.04em] uppercase ${estadoGuardado.clase}`}>
            <span aria-hidden className={`size-1.5 rounded-[1px] ${estadoGuardado.marca}`} />
            {estadoGuardado.texto}
          </p>
        )}
      </div>
      {/* Una muesca por serie, agrupadas por ejercicio: la planilla del día, de un vistazo. */}
      {total > 0 && (
        <div aria-hidden className="mt-2.5 flex gap-1.5">
          {ejercicios.map((e) =>
            e.series.length ? (
              <div key={e.id} className="flex flex-1 gap-px" style={{ flexGrow: e.series.length }}>
                {e.series.map((s) => (
                  <span
                    key={s.id}
                    className={`h-1.5 flex-1 transition-colors duration-200 ease-salida ${
                      valor(s).completada ? "bg-tinta" : s.id === actual ? "bg-acento" : "bg-hueso"
                    }`}
                  />
                ))}
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
