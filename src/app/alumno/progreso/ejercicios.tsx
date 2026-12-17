import { TrendingDown, TrendingUp } from "lucide-react";
import { LineaTendencia } from "@/components/datos/linea-tendencia";
import { fechaCorta, numero } from "@/lib/formato";
import type { Datos } from "./datos";

/** Los ejercicios que más ha hecho, con su fuerza estimada (1RM) del primer registro al último. */
export function Ejercicios({ ejercicios }: { ejercicios: Datos["ejercicios"] }) {
  const lista = ejercicios.filter((e) => e.unoRMActual !== null).slice(0, 8);
  if (!lista.length) return null;
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
      <div className="border-b border-linea p-5">
        <h2 className="text-sm font-semibold">Tu fuerza por ejercicio</h2>
        <p className="text-sm text-tenue">
          El peso que podrías levantar una vez, estimado con tu mejor serie de
          cada día.
        </p>
      </div>
      <ul className="divide-y divide-linea">
        {lista.map((e) => {
          const cambio =
            e.unoRMInicial && e.unoRMActual
              ? ((e.unoRMActual - e.unoRMInicial) / e.unoRMInicial) * 100
              : null;
          return (
            <li
              key={e.ejercicioId}
              className="flex items-center justify-between gap-3 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{e.nombre}</p>
                <p className="cifra text-xs text-tenue">
                  {e.ultimaMejor.pesoKg !== null
                    ? `Última vez: ${numero(e.ultimaMejor.pesoKg)} kg × ${e.ultimaMejor.reps ?? "—"}`
                    : `${e.sesiones} ${e.sesiones === 1 ? "vez" : "veces"}`}
                  {" · "}
                  {fechaCorta(e.ultimaFecha)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <LineaTendencia
                  valores={e.serie.map((p) => p.valor)}
                  etiqueta={`Fuerza estimada en ${e.nombre}`}
                  className="hidden sm:block"
                />
                <div className="text-right">
                  <p className="cifra text-lg leading-none">
                    {numero(e.unoRMActual)} kg
                  </p>
                  {cambio !== null && Math.abs(cambio) >= 0.5 && (
                    <p
                      className={`cifra mt-1 inline-flex items-center gap-0.5 text-xs ${cambio > 0 ? "text-exito" : "text-tenue"}`}
                    >
                      {cambio > 0 ? (
                        <TrendingUp aria-hidden className="size-3" />
                      ) : (
                        <TrendingDown aria-hidden className="size-3" />
                      )}
                      {cambio > 0 ? "+" : ""}
                      {numero(cambio, 0)} % desde el inicio
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
