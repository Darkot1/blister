"use client";

import { useState } from "react";
import { claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { GraficaProgreso } from "./grafica/grafica-progreso";

export type SerieCuerpo = {
  clave: string;
  texto: string;
  titulo: string;
  unidad: string;
  puntos: { fecha: string; valor: number }[];
  referencia?: { valor: number; etiqueta: string };
};

/**
 * Peso, grasa y perímetros en la misma gráfica: cambiar de serie desliza las marcas y vuelve a
 * dibujar el trazo (no se remonta). Solo aparecen las series con dos o más mediciones.
 */
export function PanelCuerpo({ series }: { series: SerieCuerpo[] }) {
  const [clave, setClave] = useState(series[0]?.clave);
  const elegida = series.find((s) => s.clave === clave) ?? series[0];
  if (!elegida) return null;
  return (
    <>
      {series.length > 1 && (
        <div role="group" aria-label="Medida" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto`}>
          {series.map((s) => (
            <button
              key={s.clave}
              type="button"
              aria-pressed={s.clave === elegida.clave}
              onClick={() => setClave(s.clave)}
              className={`${claseSegmento(s.clave === elegida.clave)} shrink-0 whitespace-nowrap`}
            >
              {s.texto}
            </button>
          ))}
        </div>
      )}
      <GraficaProgreso
        clave={elegida.clave}
        puntos={elegida.puntos}
        unidad={elegida.unidad}
        titulo={elegida.titulo}
        referencia={elegida.referencia}
      />
    </>
  );
}
