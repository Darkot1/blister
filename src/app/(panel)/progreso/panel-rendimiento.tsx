"use client";

import { useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import type { EjercicioProgreso, RegistroEjercicio } from "@/lib/entrenamiento/progreso";
import { fechaSinAnio, numero } from "@/lib/formato";
import { CifraAnimada } from "./cifra-animada";
import { GraficaProgreso, type PuntoProgreso } from "./grafica/grafica-progreso";

const METRICAS = {
  unoRM: { texto: "1RM est.", titulo: "1RM estimado", unidad: "kg", decimales: 1, records: true, ayuda: "Epley, mejor serie de 1 a 12 repeticiones" },
  cargaMax: { texto: "Carga máx.", titulo: "Carga máxima", unidad: "kg", decimales: 1, records: true, ayuda: "La serie más pesada de cada sesión" },
  volumen: { texto: "Volumen", titulo: "Volumen", unidad: "kg", decimales: 0, records: true, ayuda: "Kilos × repeticiones de las series hechas" },
  rpe: { texto: "RPE", titulo: "RPE medio", unidad: "RPE", decimales: 1, records: false, ayuda: "Esfuerzo percibido medio de las series" },
  rir: { texto: "RIR", titulo: "RIR medio", unidad: "RIR", decimales: 1, records: false, ayuda: "Repeticiones en reserva medias" },
} as const;
type Metrica = keyof typeof METRICAS;

const RANGOS = [
  { valor: "90", texto: "3 M", dias: 90 },
  { valor: "180", texto: "6 M", dias: 180 },
  { valor: "todo", texto: "Todo", dias: null },
] as const;
type Rango = (typeof RANGOS)[number]["valor"];

const DIA_MS = 86_400_000;

/**
 * Rendimiento por ejercicio. Cambiar de ejercicio, métrica o rango es local (sin ir al servidor):
 * la gráfica transiciona entre conjuntos de datos y las cifras cuentan hasta su nuevo valor. La URL
 * se actualiza con `replaceState` para poder compartir o recargar el mismo ejercicio.
 */
export function PanelRendimiento({ ejercicios, inicial }: { ejercicios: EjercicioProgreso[]; inicial: string }) {
  const [id, setId] = useState(inicial);
  const [metrica, setMetrica] = useState<Metrica>("unoRM");
  const [rango, setRango] = useState<Rango>("todo");
  const elegido = ejercicios.find((e) => e.ejercicioId === id) ?? ejercicios[0];

  const disponibles = (Object.keys(METRICAS) as Metrica[]).filter((k) => elegido.registros.filter((r) => valorDe(r, k) !== null).length >= 1);
  const activa: Metrica = disponibles.includes(metrica) ? metrica : (disponibles[0] ?? "volumen");
  const def = METRICAS[activa];

  // Récords sobre toda la historia (un récord no deja de serlo porque el rango lo recorte).
  const todos: PuntoProgreso[] = [];
  let mejorHasta = -Infinity;
  for (const r of elegido.registros) {
    const v = valorDe(r, activa);
    if (v === null) continue;
    const record = def.records && todos.length > 0 && v > mejorHasta;
    mejorHasta = Math.max(mejorHasta, v);
    todos.push({ fecha: r.fecha, valor: v, nota: r.nota, record });
  }
  const hasta = elegido.registros.at(-1)?.fecha;
  const dias = RANGOS.find((r) => r.valor === rango)?.dias ?? null;
  const desde = dias && hasta ? new Date(new Date(hasta).getTime() - dias * DIA_MS).toISOString() : null;
  const puntos = desde ? todos.filter((p) => p.fecha >= desde) : todos;

  const actual = puntos.at(-1)?.valor ?? null;
  const primero = puntos[0]?.valor ?? null;
  const cambio = actual !== null && primero !== null && puntos.length > 1 && primero !== 0 ? ((actual - primero) / primero) * 100 : null;
  const record = def.records && todos.length ? Math.max(...todos.map((p) => p.valor)) : null;
  const comparacion = periodos(todos);

  const elegir = (nuevo: string) => {
    setId(nuevo);
    const url = new URL(window.location.href);
    url.searchParams.set("ejercicio", nuevo);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0 border-b border-linea p-4 sm:p-5 lg:border-r lg:border-b-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Métrica" className={`${claseSegmentado} max-w-full overflow-x-auto`}>
            {disponibles.map((k) => (
              <button key={k} type="button" aria-pressed={k === activa} onClick={() => setMetrica(k)} className={`${claseSegmento(k === activa)} shrink-0 whitespace-nowrap`}>
                {METRICAS[k].texto}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Periodo" className={claseSegmentado}>
            {RANGOS.map((r) => (
              <button key={r.valor} type="button" aria-pressed={r.valor === rango} onClick={() => setRango(r.valor)} className={`${claseSegmento(r.valor === rango)} cifra`}>
                {r.texto}
              </button>
            ))}
          </div>
        </div>

        {/* El nombre cambia con un fundido corto; las cifras cuentan. */}
        <div className="relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <m.h3
              key={elegido.ejercicioId}
              className="titulo-display text-[1.75rem] leading-none"
              initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -4, filter: "blur(2px)" }}
              transition={{ duration: 0.2, ease: CURVA_SALIDA }}
            >
              {elegido.nombre}
            </m.h3>
          </AnimatePresence>
        </div>

        <dl className="mt-3 mb-4 grid grid-cols-3 gap-3 border-y border-linea py-3">
          <div className="min-w-0">
            <dt className="etiqueta">{def.titulo}</dt>
            <dd className="mt-1 leading-none">
              <CifraAnimada valor={actual} decimales={def.decimales} className="cifra-display text-[1.75rem]" />
              <span className="ml-1 font-mono text-[0.7rem] text-tenue">{def.unidad === "kg" ? "kg" : ""}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="etiqueta">{rango === "todo" ? "Desde el inicio" : "En el periodo"}</dt>
            <dd className="mt-1 leading-none">
              {cambio === null ? (
                <span className="cifra-display text-[1.75rem] text-tenue">—</span>
              ) : (
                <>
                  <span className="cifra-display text-[1.75rem]">{cambio >= 0 ? "+" : "−"}</span>
                  <CifraAnimada valor={Math.abs(cambio)} decimales={0} className="cifra-display text-[1.75rem]" />
                  <span className="ml-1 font-mono text-[0.7rem] text-tenue">%</span>
                </>
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="etiqueta">{record !== null ? "Récord" : "Sesiones"}</dt>
            <dd className="mt-1 leading-none">
              <CifraAnimada valor={record ?? elegido.sesiones} decimales={record !== null ? def.decimales : 0} className="cifra-display text-[1.75rem]" />
              {record !== null && def.unidad === "kg" && <span className="ml-1 font-mono text-[0.7rem] text-tenue">kg</span>}
            </dd>
          </div>
        </dl>

        {puntos.length >= 2 ? (
          <GraficaProgreso
            clave={`${elegido.ejercicioId}-${activa}-${rango}`}
            puntos={puntos}
            unidad={def.unidad}
            decimales={def.decimales}
            titulo={`${def.titulo} en ${elegido.nombre}`}
            alto={220}
          />
        ) : (
          <p className="trama rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 px-3 py-8 text-center text-sm text-tenue">
            {puntos.length === 1
              ? `Una sola sesión ${rango === "todo" ? "registrada" : "en este periodo"}: con la siguiente verás la evolución.`
              : "Sin datos en este periodo."}
          </p>
        )}

        <p className="mt-3 text-xs text-tenue">
          {def.ayuda}.
          {comparacion && (
            <>
              {" "}Media de las últimas 4 semanas <span className="cifra text-grafito">{numero(comparacion.actual, def.decimales)}</span> frente a{" "}
              <span className="cifra text-grafito">{numero(comparacion.anterior, def.decimales)}</span> en las 4 anteriores.
            </>
          )}
        </p>
      </div>

      <div className="min-w-0">
        <p className="etiqueta border-b border-linea bg-hueso/50 px-4 py-2.5 sm:px-5">
          Ejercicios · <span className="cifra">{ejercicios.length}</span>
        </p>
        <ul className="max-h-[26rem] divide-y divide-linea overflow-y-auto">
          {ejercicios.map((e) => {
            const esActual = e.ejercicioId === elegido.ejercicioId;
            const cambioE = e.unoRMActual !== null && e.unoRMInicial !== null && e.serie.length > 1 ? ((e.unoRMActual - e.unoRMInicial) / e.unoRMInicial) * 100 : null;
            return (
              <li key={e.ejercicioId}>
                <button
                  type="button"
                  onClick={() => elegir(e.ejercicioId)}
                  aria-current={esActual ? "true" : undefined}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-4 py-2.5 text-left transition-colors duration-150 sm:px-5 ${esActual ? "muesca bg-hueso/60" : "hover:bg-hueso/40"}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{e.nombre}</span>
                    <span className="block text-xs text-tenue">
                      <span className="cifra">{e.sesiones}</span> {e.sesiones === 1 ? "sesión" : "sesiones"} · última <span className="cifra">{fechaSinAnio(e.ultimaFecha)}</span>
                    </span>
                  </span>
                  <span className="cifra text-right text-sm">
                    {e.ultimaMejor.pesoKg !== null ? `${numero(e.ultimaMejor.pesoKg)} × ${e.ultimaMejor.reps ?? "—"}` : "—"}
                    {cambioE !== null && <span className="block text-xs text-tenue">{`${cambioE >= 0 ? "+" : "−"}${numero(Math.abs(cambioE), 0)} %`}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function valorDe(r: RegistroEjercicio, k: Metrica): number | null {
  if (k === "volumen") return r.volumen > 0 ? r.volumen : null;
  return r[k];
}

/** Media de las últimas 4 semanas frente a las 4 anteriores (desde la última sesión). null si falta un lado. */
function periodos(puntos: PuntoProgreso[]) {
  const ultimo = puntos.at(-1);
  if (!ultimo) return null;
  const fin = new Date(ultimo.fecha).getTime();
  const media = (desde: number, hasta: number) => {
    const v = puntos.filter((p) => {
      const t = new Date(p.fecha).getTime();
      return t > fin - hasta * DIA_MS && t <= fin - desde * DIA_MS;
    });
    return v.length ? v.reduce((t, p) => t + p.valor, 0) / v.length : null;
  };
  const actual = media(0, 28);
  const anterior = media(28, 56);
  return actual !== null && anterior !== null ? { actual, anterior } : null;
}
