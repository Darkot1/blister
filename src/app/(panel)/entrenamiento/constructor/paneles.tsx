"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { letraBloque } from "@/lib/entrenamiento/prescripcion";

export type Panel = "anadir" | "resumen";

const PESTANAS: readonly (readonly [Panel, string])[] = [
  ["anadir", "Añadir ejercicios"],
  ["resumen", "Resumen"],
];

export function PanelLateral({ panel, alCambiar, children }: { panel: Panel; alCambiar: (panel: Panel) => void; children: ReactNode }) {
  return (
    <aside
      aria-label="Ejercicios y resumen"
      className="hidden overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea lg:sticky lg:top-8 lg:flex lg:max-h-[calc(100dvh-4rem)] lg:flex-col"
    >
      <div className="border-b border-linea p-2">
        <div className={`${claseSegmentado} flex w-full`} role="tablist" aria-label="Panel">
          {PESTANAS.map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={panel === valor}
              aria-controls={`panel-${valor}`}
              onClick={() => alCambiar(valor)}
              className={`${claseSegmento(panel === valor)} flex-1`}
            >
              {texto}
            </button>
          ))}
        </div>
      </div>
      <div id={`panel-${panel}`} role="tabpanel" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </aside>
  );
}

/** Aparece cuando el entrenador eligió un bloque; si no, cada ejercicio cae en el bloque de su tipo. */
export function AvisoDestino({ indice, nombre, alSoltar }: { indice: number; nombre: string; alSoltar: () => void }) {
  return (
    <p className="muesca flex items-center gap-2 rounded-[var(--radius-control)] bg-hueso/60 py-2 pr-2 pl-3.5 text-sm">
      <span className="min-w-0 flex-1 truncate">
        Añadiendo a{" "}
        <span className="font-medium">
          <span className="font-mono">{letraBloque(indice)}</span> · {nombre}
        </span>
      </span>
      <button
        type="button"
        onClick={alSoltar}
        aria-label="Dejar de añadir a este bloque"
        className="tactil grid size-7 shrink-0 place-items-center rounded-[var(--radius-chip)] text-tenue transition-[color,background-color,transform] duration-150 hover:bg-superficie hover:text-tinta active:scale-[0.94]"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </p>
  );
}
