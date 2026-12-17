"use client";

import { useRef, useState, useTransition } from "react";
import type { EjercicioDeSesion, Serie } from "@/lib/entrenamiento/sesiones";
import { guardarSeries } from "../acciones";
import { aNumero, edicionDe, type Edicion, repsObjetivo, SIN_RED, texto } from "./series";

type Item = { s: Serie; nuevo: Edicion };

/**
 * Estado de la planilla: cada serie se guarda por separado y lo que no llega a la base queda marcado
 * para reintentar, así nada se pierde en silencio con mala señal.
 */
export function useRegistro(sesionId: string, ejercicios: EjercicioDeSesion[]) {
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [guardando, setGuardando] = useState<Set<string>>(new Set());
  const [fallidas, setFallidas] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const guardados = useRef(new Map<string, Edicion>());

  const valor = (s: Serie): Edicion => ediciones[s.id] ?? edicionDe(s);
  const guardado = (s: Serie) => guardados.current.get(s.id) ?? edicionDe(s);
  const editar = (s: Serie, cambio: Partial<Edicion>) => setEdiciones((ed) => ({ ...ed, [s.id]: { ...valor(s), ...cambio } }));

  const guardarLote = async (items: Item[]) => {
    if (!items.length) return;
    const ids = items.map((i) => i.s.id);
    setEdiciones((e) => ({ ...e, ...Object.fromEntries(items.map((i) => [i.s.id, i.nuevo])) }));
    setGuardando((g) => new Set([...g, ...ids]));
    let resultado: { error?: string; fallidas?: string[] };
    try {
      resultado = await guardarSeries(
        sesionId,
        items.map(({ s, nuevo }) => {
          const reps = aNumero(nuevo.repeticiones);
          return {
            serieId: s.id,
            datos: { peso: aNumero(nuevo.peso), repeticiones: reps === null ? null : Math.round(reps), rpe: s.rpe, completada: nuevo.completada },
          };
        }),
      );
    } catch {
      resultado = { error: SIN_RED, fallidas: ids };
    } finally {
      setGuardando((g) => new Set([...g].filter((id) => !ids.includes(id))));
    }
    const noGuardadas = new Set(resultado.fallidas ?? (resultado.error ? ids : []));
    for (const { s, nuevo } of items) if (!noGuardadas.has(s.id)) guardados.current.set(s.id, nuevo);
    setFallidas((f) => new Set([...[...f].filter((id) => !ids.includes(id)), ...noGuardadas]));
    setError(resultado.error ?? null);
  };

  const guardar = (s: Serie, cambio: Partial<Edicion>) => guardarLote([{ s, nuevo: { ...valor(s), ...cambio } }]);

  /**
   * Para una serie vacía se propone lo de la serie anterior (en el gimnasio casi siempre se repite la carga)
   * o, si es la primera, lo que pide el plan. Es el texto de ayuda del campo y lo que se anota al marcarla sin escribir.
   */
  const sugerencia = (e: EjercicioDeSesion, s: Serie) => {
    const i = e.series.findIndex((x) => x.id === s.id);
    const previa = i > 0 ? valor(e.series[i - 1]) : null;
    const p = e.prescripcion;
    return {
      peso: previa?.peso.trim() || (p?.peso !== null && p?.peso !== undefined ? texto(p.peso) : ""),
      repeticiones: previa?.repeticiones.trim() || texto(repsObjetivo(p?.repeticiones)),
    };
  };

  const conMarca = (e: EjercicioDeSesion, s: Serie, hecha: boolean): Item => {
    const v = valor(s);
    const propuesta = sugerencia(e, s);
    const repeticiones = hecha && v.repeticiones.trim() === "" ? propuesta.repeticiones : v.repeticiones;
    const peso = hecha && v.peso.trim() === "" ? propuesta.peso : v.peso;
    return { s, nuevo: { ...v, completada: hecha, repeticiones, peso } };
  };

  const marcar = (e: EjercicioDeSesion, s: Serie, hecha: boolean) => guardarLote([conMarca(e, s, hecha)]);

  const marcarEjercicio = (e: EjercicioDeSesion, hecha: boolean) => {
    const items: Item[] = [];
    let anterior: Edicion | null = null;
    for (const s of e.series) {
      const v = valor(s);
      if (v.completada === hecha) {
        anterior = v;
        continue;
      }
      const propio = conMarca(e, s, hecha);
      // La serie anterior puede venir en este mismo lote: se encadena lo recién propuesto.
      if (hecha && anterior) {
        if (v.peso.trim() === "" && anterior.peso.trim()) propio.nuevo.peso = anterior.peso;
        if (v.repeticiones.trim() === "" && anterior.repeticiones.trim()) propio.nuevo.repeticiones = anterior.repeticiones;
      }
      items.push(propio);
      anterior = propio.nuevo;
    }
    return guardarLote(items);
  };

  const reintentar = () => {
    const series = ejercicios.flatMap((e) => e.series).filter((s) => fallidas.has(s.id));
    void guardarLote(series.map((s) => ({ s, nuevo: valor(s) })));
  };

  /** Agregar, quitar o reabrir: sin red se avisa en vez de quedarse esperando. */
  const accion = (llamar: () => Promise<{ error?: string }>) =>
    iniciar(async () => {
      try {
        setError((await llamar()).error ?? null);
      } catch {
        setError(SIN_RED);
      }
    });

  return { valor, guardado, editar, guardar, sugerencia, marcar, marcarEjercicio, reintentar, accion, guardando, fallidas, error, setError, pendiente };
}

export type Registro = ReturnType<typeof useRegistro>;
