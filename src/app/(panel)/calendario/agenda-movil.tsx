"use client";

import { etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { ETIQUETA_ESTADO_CITA, ETIQUETA_TIPO_CITA, hora } from "@/lib/formato";
import { IconoEstadoCita, barraEstadoCita } from "./estado-cita";
import type { CitaVista } from "./cita";
import { partesDia, useAhoraLocal } from "./tiempo";

export function AgendaMovil({
  dias,
  hoy,
  porDia,
  alElegirCita,
}: {
  dias: string[];
  hoy: string;
  porDia: Map<string, CitaVista[]>;
  alElegirCita: (id: string) => void;
}) {
  const ahora = useAhoraLocal();
  return (
    <ol className="space-y-5 md:hidden">
      {dias.map((d) => {
        const lista = porDia.get(d) ?? [];
        const esHoy = d === hoy;
        const { semana, numero } = partesDia(d);
        return (
          <li key={d} aria-current={esHoy ? "date" : undefined}>
            {/* Cabecera del día como renglón de planilla: cifra del día, rótulo y regla. */}
            <h3 className="mb-2 flex items-baseline gap-2 border-b border-linea pb-1.5">
              <span className={`cifra-display text-[1.75rem] ${esHoy ? "text-tinta" : "text-grafito"}`}>{numero}</span>
              <span className={`etiqueta ${esHoy ? "text-tinta" : ""}`}>{semana}</span>
              <span className="sr-only">{etiquetaDiaLarga(d)}</span>
              {esHoy && (
                <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[0.6875rem] font-semibold tracking-[0.06em] text-acento uppercase">
                  <span aria-hidden className="size-1.5 bg-acento" />
                  Hoy
                </span>
              )}
              {!lista.length && <span className={`text-sm text-tenue ${esHoy ? "" : "ml-auto"}`}>Sin citas</span>}
            </h3>
            {lista.length > 0 && (
              <ul className="divide-y divide-linea overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
                {lista.map((c) => {
                  const inicio = partesLocales(c.iniciaEn).minutos;
                  const fin = partesLocales(c.terminaEn).minutos;
                  const enCurso = esHoy && ahora?.fecha === d && ahora.minutos >= inicio && ahora.minutos < fin && c.estado !== "no_asistio";
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => alElegirCita(c.id)}
                        className={`flex min-h-14 w-full items-center gap-3 py-2.5 pr-4 pl-3 text-left transition-colors duration-150 hover:bg-hueso/40 ${enCurso ? "bg-hueso/60" : ""}`}
                      >
                        <span aria-hidden className={`h-9 w-[3px] shrink-0 rounded-[1px] ${enCurso ? "bg-acento" : barraEstadoCita(c.estado)}`} />
                        <span className="w-[5.5rem] shrink-0">
                          <span className="cifra block text-[0.8125rem] whitespace-nowrap text-tinta">{hora(c.iniciaEn)}</span>
                          <span className="cifra block text-[0.6875rem] whitespace-nowrap text-tenue">{hora(c.terminaEn)}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate ${c.estado === "no_asistio" ? "text-tenue line-through" : "font-semibold"}`}>{c.alumno}</span>
                          <span className="block truncate text-sm text-tenue">
                            {c.rutina ? `${c.rutina.dia} · ${c.rutina.plan}` : ETIQUETA_TIPO_CITA[c.tipo] ?? c.tipo}
                          </span>
                        </span>
                        {enCurso ? (
                          <span className="shrink-0 font-mono text-[0.625rem] font-semibold tracking-[0.06em] text-acento uppercase">Ahora</span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-tenue">
                            <IconoEstadoCita estado={c.estado} className="size-4" />
                            <span className="sr-only">{ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}</span>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
