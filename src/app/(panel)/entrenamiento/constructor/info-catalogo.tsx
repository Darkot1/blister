"use client";

import { useCallback, useMemo } from "react";
import type { Catalogo } from "@/lib/entrenamiento/cargar";
import type { RolMuscular } from "@/components/anatomia/mapa-corporal";
import { AvisoEjercicioCondicion } from "@/components/comunes/aviso-condiciones";
import { avisosDeEjercicio, type CondicionAviso } from "@/lib/condiciones";
import type { DiaEstado } from "./estado";

/** Índices del catálogo y avisos por condiciones del alumno, listos para el constructor. */
export function useInfoCatalogo(catalogo: Catalogo, condiciones: CondicionAviso[] | undefined) {
  const infoEjercicio = useMemo(() => new Map(catalogo.ejercicios.map((e) => [e.id, e])), [catalogo.ejercicios]);

  const nombreMusculo = useMemo(() => {
    const nombres = new Map(catalogo.musculos.map((m) => [m.slug, m.nombre]));
    return (slug: string) => nombres.get(slug) ?? slug;
  }, [catalogo.musculos]);

  const principalesDe = useMemo(() => {
    const mapa = new Map<string, string[]>();
    for (const r of catalogo.relaciones) {
      if (r.rol !== "principal") continue;
      mapa.set(r.ejercicioId, [...(mapa.get(r.ejercicioId) ?? []), nombreMusculo(r.slug)]);
    }
    return new Map([...mapa].map(([k, v]) => [k, v.join(", ")]));
  }, [catalogo.relaciones, nombreMusculo]);

  const resaltados = useMemo(() => {
    const mapa = new Map<string, Record<string, RolMuscular>>();
    for (const r of catalogo.relaciones) mapa.set(r.ejercicioId, { ...mapa.get(r.ejercicioId), [r.slug]: r.rol });
    return mapa;
  }, [catalogo.relaciones]);
  const resaltadosDe = useCallback((ejercicioId: string) => resaltados.get(ejercicioId) ?? {}, [resaltados]);

  const avisosDe = useCallback(
    (ejercicioId: string, lista = condiciones) => (lista?.length ? avisosDeEjercicio(Object.keys(resaltados.get(ejercicioId) ?? {}), lista) : []),
    [resaltados, condiciones],
  );

  const infoDe = useCallback(
    (ejercicioId: string) => {
      const avisos = avisosDe(ejercicioId);
      return {
        nombre: infoEjercicio.get(ejercicioId)?.nombre ?? "Ejercicio no disponible",
        musculos: principalesDe.get(ejercicioId) ?? "",
        resaltados: resaltadosDe(ejercicioId),
        aviso: avisos.length ? <AvisoEjercicioCondicion avisos={avisos} nombreMusculo={nombreMusculo} className="mt-0.5" /> : null,
      };
    },
    [infoEjercicio, principalesDe, resaltadosDe, avisosDe, nombreMusculo],
  );

  const nivelCatalogo = useCallback(
    (ejercicioId: string) => {
      const avisos = avisosDe(ejercicioId);
      return avisos.length ? { nivel: avisos[0].condicion.nivel, texto: avisos.map((a) => a.condicion.etiqueta).join(", ") } : null;
    },
    [avisosDe],
  );

  /** Nombres de los ejercicios de la rutina que tocan alguna de estas condiciones (para asignar a otro alumno). */
  const afectadosEn = useCallback(
    (dias: DiaEstado[], lista: CondicionAviso[]) => {
      const nombres = new Set<string>();
      for (const d of dias)
        for (const b of d.bloques)
          for (const e of b.ejercicios) if (avisosDe(e.ejercicio_id, lista).length) nombres.add(infoEjercicio.get(e.ejercicio_id)?.nombre ?? "");
      return [...nombres].filter(Boolean);
    },
    [avisosDe, infoEjercicio],
  );

  return { principalesDe, resaltadosDe, infoDe, nivelCatalogo: condiciones?.length ? nivelCatalogo : undefined, afectadosEn };
}
