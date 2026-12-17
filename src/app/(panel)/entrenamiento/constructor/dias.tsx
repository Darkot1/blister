"use client";

import { ArrowLeft, ArrowRight, Clock, Copy, Plus, Trash2 } from "lucide-react";
import { claseControl } from "@/components/ui/campo";
import { GrupoMenu, MenuAcciones, OpcionMenu } from "@/components/ui/menu";
import { NOMBRES_DIA } from "@/lib/entrenamiento/prescripcion";
import { minutosDia } from "./ayudas";
import { contarEjercicios, type DiaEstado } from "./estado";

export const MAX_DIAS = 7;

export function PestanasDias({
  dias,
  actual,
  esPlan,
  alElegir,
  alAnadir,
}: {
  dias: DiaEstado[];
  actual: number;
  esPlan: boolean;
  alElegir: (indice: number) => void;
  alAnadir: () => void;
}) {
  return (
    <nav aria-label={esPlan ? "Días del plan" : "Días de la rutina"} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pt-1 pb-1.5 [scrollbar-width:thin]">
      {dias.map((d, i) => {
        const activo = i === actual;
        return (
          <button
            key={d.clave}
            type="button"
            onClick={() => alElegir(i)}
            aria-current={activo ? "true" : undefined}
            className={`inline-flex h-11 shrink-0 items-center gap-2.5 rounded-[var(--radius-control)] border pr-3.5 pl-3 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
              activo
                ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
                : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
            }`}
          >
            <span className={`cifra text-[0.6875rem] ${activo ? "opacity-60" : "text-tenue"}`}>D{i + 1}</span>
            <span className="max-w-40 truncate">{d.nombre || `Día ${i + 1}`}</span>
            <span className={`cifra min-w-5 rounded-[var(--radius-chip)] px-1 text-center text-[0.6875rem] ${activo ? "bg-sobre-tinta/15" : "bg-hueso text-tenue"}`}>
              {contarEjercicios(d)}
            </span>
          </button>
        );
      })}
      {dias.length < MAX_DIAS && (
        <button
          type="button"
          onClick={alAnadir}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/70 px-3.5 text-sm font-medium text-tenue transition-[color,border-color,transform] duration-150 ease-salida hover:border-linea-fuerte hover:text-tinta active:scale-[0.97]"
        >
          <Plus aria-hidden className="size-4" /> Día
        </button>
      )}
    </nav>
  );
}

export function CabeceraDia({
  dia,
  indice,
  total,
  alRenombrar,
  alDuplicar,
  alMover,
  alQuitar,
}: {
  dia: DiaEstado;
  indice: number;
  total: number;
  alRenombrar: (nombre: string) => void;
  alDuplicar: () => void;
  alMover: (direccion: -1 | 1) => void;
  alQuitar: () => void;
}) {
  const minutos = minutosDia(dia.bloques);
  const nombrePorDefecto = !dia.nombre.trim() || /^d[ií]a \d+$/i.test(dia.nombre.trim());

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="titulo-dia" className="sr-only">
          {dia.nombre}
        </h2>
        <label htmlFor="dia-nombre" className="sr-only">
          Nombre del día
        </label>
        <input
          id="dia-nombre"
          value={dia.nombre}
          onChange={(e) => alRenombrar(e.target.value)}
          placeholder="Ej.: Empuje, Pierna, Full body"
          maxLength={60}
          className={`${claseControl} min-w-0 flex-1 font-semibold sm:max-w-xs`}
        />
        {minutos > 0 && (
          <span className="inline-flex items-center gap-1.5 text-sm text-tenue" title="Duración estimada de la sesión">
            <Clock aria-hidden className="size-4" />
            <span className="cifra">≈{minutos} min</span>
          </span>
        )}
        <MenuAcciones etiqueta={`Acciones del día ${dia.nombre || indice + 1}`} className="ml-auto">
          <OpcionMenu icono={Copy} alElegir={alDuplicar} disabled={total >= MAX_DIAS}>
            Duplicar día
          </OpcionMenu>
          <OpcionMenu icono={ArrowLeft} alElegir={() => alMover(-1)} disabled={indice === 0}>
            Mover a la izquierda
          </OpcionMenu>
          <OpcionMenu icono={ArrowRight} alElegir={() => alMover(1)} disabled={indice === total - 1}>
            Mover a la derecha
          </OpcionMenu>
          <GrupoMenu>
            <OpcionMenu icono={Trash2} alElegir={alQuitar} peligro>
              Quitar día
            </OpcionMenu>
          </GrupoMenu>
        </MenuAcciones>
      </div>

      {nombrePorDefecto && (
        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          <span className="etiqueta mr-1">¿Qué se entrena?</span>
          {NOMBRES_DIA.map((nombre) => (
            <button
              key={nombre}
              type="button"
              onClick={() => alRenombrar(nombre)}
              className="tactil h-7 rounded-[var(--radius-chip)] border border-linea bg-superficie px-2.5 text-xs font-medium text-grafito transition-[color,border-color,transform] duration-150 hover:border-linea-fuerte hover:text-tinta active:scale-[0.97]"
            >
              {nombre}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
