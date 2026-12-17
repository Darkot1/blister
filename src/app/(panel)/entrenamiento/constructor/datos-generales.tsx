"use client";

import { useState, type Ref } from "react";
import { Plus } from "lucide-react";
import { claseAreaTexto, claseSelector } from "@/components/ui/campo";
import { Tarjeta } from "@/components/ui/tarjeta";
import { ETIQUETA_TIPO_OBJETIVO } from "@/lib/formato";
import type { EstadoRutina } from "./estado";

type Campo = "nombre" | "tipo_objetivo" | "descripcion";

export function DatosGenerales({
  estado,
  esPlan,
  nueva,
  refNombre,
  alCambiar,
}: {
  estado: EstadoRutina;
  esPlan: boolean;
  nueva: boolean;
  refNombre: Ref<HTMLInputElement>;
  alCambiar: (campo: Campo, valor: string) => void;
}) {
  const [descripcionAbierta, setDescripcionAbierta] = useState(Boolean(estado.descripcion));

  return (
    <Tarjeta className="space-y-4 p-4 sm:p-5">
      <div>
        <label htmlFor="rutina-nombre" className="etiqueta mb-1.5 block">
          {esPlan ? "Nombre del plan" : "Nombre de la rutina"}
        </label>
        <input
          ref={refNombre}
          id="rutina-nombre"
          value={estado.nombre}
          onChange={(e) => alCambiar("nombre", e.target.value)}
          placeholder="Ej.: Torso-pierna, 4 días"
          maxLength={120}
          autoFocus={nueva}
          className="titulo-display -mx-2 h-12 w-[calc(100%+1rem)] rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 text-[2rem] leading-none transition-[border-color,box-shadow] duration-150 placeholder:text-tenue/60 hover:border-linea focus:border-acento focus:ring-[3px] focus:ring-acento/20 focus:outline-none"
        />
      </div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="w-full sm:w-64">
          <label htmlFor="rutina-objetivo" className="mb-1.5 block text-sm font-medium text-grafito">
            Objetivo
          </label>
          <select
            id="rutina-objetivo"
            value={estado.tipo_objetivo}
            onChange={(e) => alCambiar("tipo_objetivo", e.target.value)}
            aria-describedby="rutina-objetivo-ayuda"
            className={claseSelector}
          >
            <option value="">Sin objetivo definido</option>
            {Object.entries(ETIQUETA_TIPO_OBJETIVO).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </div>
        <p id="rutina-objetivo-ayuda" className="pb-2.5 text-xs text-tenue">
          Propone las series y descansos de cada ejercicio.
        </p>
        {!descripcionAbierta && (
          <button
            type="button"
            onClick={() => setDescripcionAbierta(true)}
            className="mb-2 ml-auto inline-flex items-center gap-1 rounded-[var(--radius-chip)] text-sm font-medium text-tenue transition-colors duration-150 hover:text-tinta"
          >
            <Plus aria-hidden className="size-4" /> Descripción
          </button>
        )}
      </div>
      {descripcionAbierta && (
        <div>
          <label htmlFor="rutina-descripcion" className="mb-1.5 block text-sm font-medium text-grafito">
            Descripción
          </label>
          <textarea
            id="rutina-descripcion"
            value={estado.descripcion}
            onChange={(e) => alCambiar("descripcion", e.target.value)}
            maxLength={1000}
            placeholder="Para quién es, cómo progresar, qué cuidar…"
            className={claseAreaTexto}
          />
        </div>
      )}
    </Tarjeta>
  );
}
