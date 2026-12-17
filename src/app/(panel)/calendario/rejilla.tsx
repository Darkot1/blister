"use client";

import { HORA_FIN_DIA, HORA_INICIO_DIA, etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { ETIQUETA_ESTADO_CITA, hora } from "@/lib/formato";
import { IconoEstadoCita, tonoEstadoCita } from "./estado-cita";
import { type Borrador, type CitaVista, queSeHace } from "./cita";
import { pad, partesDia, useAhoraLocal } from "./tiempo";

const PX_HORA = 56;
const HORAS = Array.from({ length: HORA_FIN_DIA - HORA_INICIO_DIA }, (_, i) => HORA_INICIO_DIA + i);
const MIN_INICIO = HORA_INICIO_DIA * 60;
const MIN_FIN = HORA_FIN_DIA * 60;

export function RejillaSemana({
  dias,
  hoy,
  porDia,
  alElegirHueco,
  alElegirCita,
}: {
  dias: string[];
  hoy: string;
  porDia: Map<string, CitaVista[]>;
  alElegirHueco: (b: Borrador) => void;
  alElegirCita: (id: string) => void;
}) {
  const ahora = useAhoraLocal();

  return (
    <div className="hidden overflow-x-auto rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea md:block">
      <div className="grid min-w-[46rem] grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
        {/* Encabezado de días: rótulo mono y la cifra del día; hoy, en tinta con la cinta naranja debajo. */}
        <div className="border-b border-linea" />
        {dias.map((d) => {
          const { semana, numero } = partesDia(d);
          const esHoy = d === hoy;
          return (
            <div
              key={d}
              aria-current={esHoy ? "date" : undefined}
              className={`relative flex items-baseline justify-center gap-1.5 border-b border-l border-linea px-2 pt-3 pb-2.5 ${esHoy ? "bg-hueso/40" : ""}`}
            >
              <span className={`etiqueta ${esHoy ? "text-tinta" : ""}`}>{semana}</span>
              <span className={`cifra-display text-[1.625rem] ${esHoy ? "text-tinta" : "text-grafito"}`}>{numero}</span>
              {esHoy && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] bg-acento" />}
            </div>
          );
        })}

        {/* Horas */}
        <div className="relative" style={{ height: HORAS.length * PX_HORA }}>
          {HORAS.map((h, i) => (
            <span key={h} className="cifra absolute right-2 -translate-y-1/2 text-[0.7rem] text-tenue" style={{ top: i * PX_HORA }}>
              {i === 0 ? "" : `${pad(h)}:00`}
            </span>
          ))}
        </div>

        {dias.map((d) => (
          <div key={d} className={`relative border-l border-linea ${d === hoy ? "bg-hueso/40" : ""}`}>
            {/* Clic en un hueco: crea una cita en esa media hora. El teclado usa el botón "Nueva cita". */}
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="absolute inset-0 cursor-cell"
              onClick={(e) => {
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const minutos = MIN_INICIO + Math.floor(y / (PX_HORA / 2)) * 30;
                alElegirHueco({ fecha: d, hora: `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}` });
              }}
            />
            {HORAS.slice(1).map((h, i) => (
              <div key={h} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-linea/70"
                style={{ top: (i + 1) * PX_HORA }} />
            ))}

            {ahora && ahora.fecha === d && ahora.minutos >= MIN_INICIO && ahora.minutos < MIN_FIN && (
              // Por encima de las citas (z-30 > z-20) y sin capturar clics: se ve aunque cruce una cita.
              <div aria-hidden className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-acento shadow-[0_0_0_1px_var(--superficie)]"
                style={{ top: ((ahora.minutos - MIN_INICIO) / 60) * PX_HORA }}>
                <span className="absolute -top-[5px] -left-px size-2 bg-acento" />
                <span className="cifra absolute -top-2.5 right-1 rounded-[var(--radius-chip)] bg-acento px-1 text-[0.625rem] leading-4 font-semibold text-sobre-acento">
                  {pad(Math.floor(ahora.minutos / 60))}:{pad(ahora.minutos % 60)}
                </span>
              </div>
            )}

            {porDia.get(d)?.map((c) => {
              // Una cita fuera del horario visible se pega al borde en lugar de desaparecer.
              const inicio = Math.min(Math.max(partesLocales(c.iniciaEn).minutos, MIN_INICIO), MIN_FIN - 30);
              const finReal = partesLocales(c.terminaEn);
              const fin = finReal.fecha !== d ? MIN_FIN : Math.min(Math.max(finReal.minutos, inicio + 30), MIN_FIN);
              const alto = Math.max(((fin - inicio) / 60) * PX_HORA - 2, 22);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => alElegirCita(c.id)}
                  // El estado solo se ve por color e icono, y la hora no cabe en citas cortas: se dicen completos.
                  aria-label={`${c.alumno}, ${etiquetaDiaLarga(d)} ${hora(c.iniciaEn)}, ${queSeHace(c)}, ${ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}`}
                  title={`${hora(c.iniciaEn)} · ${c.alumno} · ${ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}`}
                  className={`absolute inset-x-1 z-20 overflow-hidden rounded-[var(--radius-chip)] px-2 py-1 text-left text-xs leading-tight transition-[box-shadow] duration-150 hover:ring-1 hover:ring-tinta/50 ${tonoEstadoCita(c.estado)}`}
                  style={{ top: ((inicio - MIN_INICIO) / 60) * PX_HORA + 1, height: alto }}
                >
                  <span className="flex items-center gap-1 truncate font-semibold">
                    <IconoEstadoCita estado={c.estado} className="size-3 shrink-0" />
                    <span className="truncate">{c.alumno}</span>
                  </span>
                  {alto > 36 && (
                    <span className="block truncate opacity-80">
                      <span className="cifra">{hora(c.iniciaEn)}</span> · {queSeHace(c)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
