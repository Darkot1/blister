"use client";

import { Check, CheckCheck, Minus, Plus } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Boton } from "@/components/ui/boton";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { Tarjeta } from "@/components/ui/tarjeta";
import { numero } from "@/lib/formato";
import type { EjercicioDeSesion } from "@/lib/entrenamiento/sesiones";
import { agregarSerie, quitarSerie } from "../acciones";
import { MarcaHecha } from "./marca-hecha";
import { dosCifras, resumenSeries } from "./series";
import type { Registro } from "./use-registro";

/** Número, kilos, repeticiones y el sello de "hecha". */
const COLUMNAS = "grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] sm:gap-3";

const claseCifra =
  "cifra h-12 w-full min-w-0 rounded-[var(--radius-control)] border border-linea-fuerte/70 bg-fondo/40 px-2 text-center text-lg text-tinta placeholder:text-tenue/70 " +
  "transition-[border-color,box-shadow] duration-150 ease-salida hover:border-linea-fuerte focus:border-acento focus:ring-[3px] focus:ring-acento/20 focus:outline-none disabled:opacity-60";

export function TarjetaEjercicio({
  e,
  i,
  sesionId,
  registro,
  actual,
  quieto,
  aviso,
}: {
  e: EjercicioDeSesion;
  i: number;
  sesionId: string;
  registro: Registro;
  actual: string | null;
  quieto: boolean;
  aviso?: React.ReactNode;
}) {
  const { valor, guardado, editar, guardar, sugerencia, marcar, marcarEjercicio, accion, fallidas, pendiente } = registro;
  const p = e.prescripcion;
  const detalle = p
    ? [p.peso !== null && `${numero(p.peso)} ${p.unidad}`, p.rir !== null && `RIR ${numero(p.rir)}`, p.descanso !== null && `${p.descanso} s descanso`]
        .filter(Boolean)
        .join(" · ")
    : "";
  const unidad = e.series[0]?.unidad_peso ?? p?.unidad ?? "kg";
  const ultima = e.series.at(-1);
  const completo = e.series.length > 0 && e.series.every((s) => valor(s).completada);
  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby={`ej-${e.id}`}>
        <div className="flex items-start justify-between gap-3 border-b border-linea px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <p className="etiqueta flex items-center gap-2">
              <span className="cifra">{dosCifras(i + 1)}</span>
              {/* Todas sus series hechas: el ejercicio queda sellado en la lista. */}
              <AnimatePresence initial={false}>
                {completo && (
                  <m.span
                    initial={quieto ? { opacity: 0 } : { opacity: 0, scale: 1.4 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.2, ease: CURVA_SALIDA }}
                    className="inline-flex h-[1.125rem] items-center gap-1 rounded-[var(--radius-chip)] bg-tinta px-1.5 text-sobre-tinta"
                  >
                    <Check aria-hidden className="size-3" strokeWidth={3} />
                    Hecho
                  </m.span>
                )}
              </AnimatePresence>
            </p>
            <h2 id={`ej-${e.id}`} className="titulo-display mt-1.5 text-[1.625rem] leading-none">
              {e.nombre}
            </h2>
            {detalle && <p className="cifra mt-1.5 text-xs text-grafito">{detalle}</p>}
            {e.cambiadoDe && <p className="mt-1.5 text-xs text-grafito">El alumno lo cambió: en el plan era {e.cambiadoDe}.</p>}
            {aviso}
          </div>
          {p && (
            <p className="cifra shrink-0 rounded-[var(--radius-chip)] bg-hueso px-2 py-1 text-xs text-grafito">
              <span className="sr-only">Objetivo: </span>
              {p.series ?? "—"} × {p.repeticiones ?? "—"}
            </p>
          )}
        </div>
        {e.ultimaVez && (
          <p className="flex items-baseline gap-2 border-b border-linea bg-hueso/30 px-4 py-2 sm:px-5">
            <span className="etiqueta shrink-0">Última vez</span>
            <span className="cifra min-w-0 truncate text-xs text-grafito">{resumenSeries(e.ultimaVez.series)}</span>
          </p>
        )}

        <div className={`etiqueta ${COLUMNAS} px-4 pt-2.5 pb-1.5 sm:px-5`} aria-hidden>
          <span>Serie</span>
          <span className="text-center">{unidad}</span>
          <span className="text-center">Reps</span>
          <span className="text-right">Hecha</span>
        </div>
        <ol className="divide-y divide-linea border-t border-linea">
          {/* Las series nuevas se abren paso y las quitadas se cierran (acción ocasional, corta). */}
          <AnimatePresence initial={false}>
            {e.series.map((s) => {
              const v = valor(s);
              const id = (campo: string) => `${s.id}-${campo}`;
              const propuesta = sugerencia(e, s);
              const ahora = s.id === actual;
              return (
                <m.li
                  key={s.id}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={quieto ? { duration: 0 } : { duration: 0.2, ease: CURVA_SALIDA }}
                  className="overflow-hidden"
                >
                  <div className={`${COLUMNAS} items-center px-4 py-2 sm:px-5 ${ahora ? "muesca bg-hueso/60" : ""}`}>
                    <span className={`cifra text-sm ${ahora ? "font-semibold text-acento" : v.completada ? "text-tinta" : "text-tenue"}`}>
                      {dosCifras(s.numero_serie)}
                      {ahora && <span className="sr-only"> (la que toca)</span>}
                    </span>
                    <label className="sr-only" htmlFor={id("peso")}>
                      Peso de la serie {s.numero_serie} en {unidad}
                    </label>
                    <input
                      id={id("peso")}
                      inputMode="decimal"
                      enterKeyHint="next"
                      autoComplete="off"
                      value={v.peso}
                      placeholder={propuesta.peso || "—"}
                      onFocus={(ev) => ev.target.select()}
                      onChange={(ev) => editar(s, { peso: ev.target.value })}
                      onBlur={(ev) => ev.target.value !== guardado(s).peso && guardar(s, { peso: ev.target.value })}
                      className={claseCifra}
                    />
                    <label className="sr-only" htmlFor={id("reps")}>
                      Repeticiones de la serie {s.numero_serie}
                    </label>
                    <input
                      id={id("reps")}
                      inputMode="numeric"
                      enterKeyHint="done"
                      autoComplete="off"
                      value={v.repeticiones}
                      placeholder={propuesta.repeticiones || p?.repeticiones || "—"}
                      onFocus={(ev) => ev.target.select()}
                      onChange={(ev) => editar(s, { repeticiones: ev.target.value })}
                      onBlur={(ev) => ev.target.value !== guardado(s).repeticiones && guardar(s, { repeticiones: ev.target.value })}
                      className={claseCifra}
                    />
                    <MarcaHecha
                      hecha={v.completada}
                      quieto={quieto}
                      aria-label={`Serie ${s.numero_serie} hecha${fallidas.has(s.id) ? " (sin guardar)" : ""}`}
                      fallida={fallidas.has(s.id)}
                      onClick={() => void marcar(e, s, !v.completada)}
                    />
                  </div>
                </m.li>
              );
            })}
          </AnimatePresence>
        </ol>
        <div className="flex flex-wrap gap-0.5 border-t border-linea px-1 py-1.5 sm:gap-1 sm:px-3">
          {e.series.length > 1 && (
            <Boton type="button" variante="fantasma" className={`h-11 px-2.5 sm:px-3 ${completo ? "text-tenue" : ""}`} onClick={() => void marcarEjercicio(e, !completo)}
              aria-label={completo ? "Desmarcar todas las series" : "Marcar todas las series"}
            >
              <CheckCheck aria-hidden className="size-4" /> {completo ? "Desmarcar" : "Marcar"}
              <span className="-ml-1 hidden sm:inline">todas</span>
            </Boton>
          )}
          <Boton type="button" variante="fantasma" className="h-11 px-2.5 sm:px-3" disabled={pendiente} onClick={() => accion(() => agregarSerie(sesionId, e.id))}>
            <Plus aria-hidden className="size-4" /> Serie
          </Boton>
          {ultima && !valor(ultima).completada && (
            <Boton
              type="button"
              variante="fantasma"
              className="ml-auto h-11 px-2.5 text-tenue sm:px-3"
              disabled={pendiente}
              onClick={() => accion(() => quitarSerie(ultima.id))}
              aria-label="Quitar la última serie"
            >
              <Minus aria-hidden className="size-4" /> Quitar<span className="hidden sm:inline"> la última</span>
            </Boton>
          )}
        </div>
      </section>
    </Tarjeta>
  );
}
