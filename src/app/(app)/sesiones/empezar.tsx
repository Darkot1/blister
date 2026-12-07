"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Play } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { clasesBoton } from "@/components/ui/boton";
import { empezarSesion } from "./acciones";

type Dia = { id: string; nombre: string; orden: number };

/** El día que le toca en placa tiza: en la lista de alumnos hay muchos y el naranja es uno por vista. */

/**
 * Días de la rutina activa del alumno, cada uno un botón que empieza la sesión ahora mismo
 * (sin cita). El que toca a continuación va resaltado: en naranja (`primario`) cuando es la única
 * rutina en pantalla, en placa tiza (`placa`) cuando hay varias.
 */
export function DiasRutina({
  dias,
  siguienteId,
  destacar = "placa",
}: {
  dias: Dia[];
  siguienteId: string | null;
  destacar?: "primario" | "placa";
}) {
  const [pendiente, iniciar] = useTransition();
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-2">
        {dias.map((d) => {
          const toca = d.id === siguienteId;
          return (
            <li key={d.id}>
              <button
                type="button"
                disabled={pendiente}
                aria-label={`Empezar ahora: día ${d.orden}, ${d.nombre}${toca ? " (le toca)" : ""}`}
                onClick={() => {
                  setEligiendo(d.id);
                  setError(null);
                  iniciar(async () => {
                    // Si sale bien, la acción abre la sesión; aquí solo vuelve un error.
                    const resultado = await empezarSesion(d.id);
                    setError(resultado?.error ?? null);
                    setEligiendo(null);
                  });
                }}
                className={
                  toca && destacar === "primario"
                    ? clasesBoton("primario", "h-10 max-w-full px-3 disabled:opacity-60")
                    : clasesBoton(toca ? "placa" : "secundario", "h-10 max-w-full px-3 disabled:opacity-60")
                }
              >
                <Play aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate">
                  {pendiente && eligiendo === d.id ? (
                    "Preparando…"
                  ) : (
                    <>
                      <span className="cifra font-normal opacity-70">D{d.orden}</span> {d.nombre}
                    </>
                  )}
                </span>
                {toca && !(pendiente && eligiendo === d.id) && (
                  <span className="font-mono text-[0.625rem] tracking-[0.06em] uppercase opacity-75">le toca</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <Aviso>{error}</Aviso>}
    </div>
  );
}

/**
 * Versión de una fila para la lista de alumnos: un solo botón con el día que le toca y,
 * plegados en «Otro día», los demás. Menos ruido cuando hay muchos alumnos en pantalla.
 */
export function EmpezarSiguiente({ dias, siguienteId, alumno }: { dias: Dia[]; siguienteId: string | null; alumno: string }) {
  const [pendiente, iniciar] = useTransition();
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const siguiente = dias.find((d) => d.id === siguienteId) ?? dias[0];
  const otros = dias.filter((d) => d.id !== siguiente?.id);

  const empezar = (d: Dia) => {
    setEligiendo(d.id);
    setError(null);
    iniciar(async () => {
      // Si sale bien, la acción abre la sesión; aquí solo vuelve un error.
      const resultado = await empezarSesion(d.id);
      setError(resultado?.error ?? null);
      setEligiendo(null);
    });
  };

  if (!siguiente) return null;
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={pendiente}
          onClick={() => empezar(siguiente)}
          aria-label={`Empezar ahora con ${alumno}: día ${siguiente.orden}, ${siguiente.nombre}`}
          className={clasesBoton("secundario", "h-9 max-w-[14rem] px-3 disabled:opacity-60")}
        >
          <Play aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">
            {pendiente && eligiendo === siguiente.id ? "Preparando…" : (
              <>
                <span className="cifra font-normal opacity-70">D{siguiente.orden}</span> {siguiente.nombre}
              </>
            )}
          </span>
        </button>
        {otros.length > 0 && (
          <details className="group relative">
            <summary
              aria-label={`Otro día de la rutina de ${alumno}`}
              className={clasesBoton("fantasma", "h-9 cursor-pointer list-none px-2 [&::-webkit-details-marker]:hidden")}
            >
              <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <ul className="absolute top-full right-0 z-20 mt-1 w-56 rounded-[var(--radius-control)] bg-superficie p-1 shadow-flotante ring-1 ring-linea">
              <li className="etiqueta px-2.5 pt-1.5 pb-1">Otro día</li>
              {otros.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() => empezar(d)}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-chip)] px-2.5 py-2 text-left text-sm hover:bg-hueso disabled:opacity-60"
                  >
                    <span className="cifra text-xs text-tenue">D{d.orden}</span>
                    <span className="truncate">{pendiente && eligiendo === d.id ? "Preparando…" : d.nombre}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {error && <p className="text-xs text-peligro">{error}</p>}
    </div>
  );
}
