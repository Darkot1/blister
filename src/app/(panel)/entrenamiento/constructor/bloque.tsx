"use client";

import { useId } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { GrupoMenu, MenuAcciones, OpcionMenu } from "@/components/ui/menu";
import { AYUDA_BLOQUE, ETIQUETA_BLOQUE, TIPOS_BLOQUE, esPorRondas, letraBloque, type TipoBloque } from "@/lib/entrenamiento/prescripcion";
import type { BloqueEstado, EjercicioEstado } from "./estado";
import { COLUMNAS_PRESCRIPCION, FilaEjercicio, claseCompacta } from "./fila-ejercicio";
import { ICONO_BLOQUE } from "./iconos";
import { anunciosDnd, instruccionesDnd } from "@/lib/dnd-accesible";
import type { RolMuscular } from "@/components/anatomia/mapa-corporal";

/** Al arrastrar, el ejercicio solo se mueve en vertical. */
const soloVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

type CampoEjercicio = Exclude<keyof EjercicioEstado, "clave" | "ejercicio_id">;

export function EditorBloque({
  bloque,
  indice,
  total,
  destino,
  infoDe,
  alCambiar,
  alCambiarTipo,
  alMover,
  alQuitar,
  alCambiarEjercicio,
  alMoverEjercicio,
  alDuplicarEjercicio,
  alQuitarEjercicio,
  alAnadir,
}: {
  bloque: BloqueEstado;
  indice: number;
  total: number;
  /** ¿Los ejercicios que se elijan en el catálogo caen en este bloque? */
  destino: boolean;
  infoDe: (ejercicioId: string) => { nombre: string; musculos: string; resaltados: Record<string, RolMuscular>; aviso?: React.ReactNode };
  alCambiar: (campo: "nombre" | "rondas" | "descanso_segundos" | "notas", valor: string) => void;
  alCambiarTipo: (tipo: TipoBloque) => void;
  alMover: (direccion: -1 | 1) => void;
  alQuitar: () => void;
  alCambiarEjercicio: (i: number, campo: CampoEjercicio, valor: string) => void;
  alMoverEjercicio: (desde: number, hasta: number) => void;
  alDuplicarEjercicio: (i: number) => void;
  alQuitarEjercicio: (i: number) => void;
  alAnadir: () => void;
}) {
  const idDnd = useId();
  const letra = letraBloque(indice);
  const porRondas = esPorRondas(bloque.tipo);
  const Icono = ICONO_BLOQUE[bloque.tipo];
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const alSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const desde = bloque.ejercicios.findIndex((e) => e.clave === active.id);
    const hasta = bloque.ejercicios.findIndex((e) => e.clave === over.id);
    if (desde >= 0 && hasta >= 0) alMoverEjercicio(desde, hasta);
  };

  const id = (campo: string) => `${bloque.clave}-${campo}`;

  return (
    <section
      aria-label={`Bloque ${letra}: ${bloque.nombre}`}
      className={`@container rounded-[var(--radius-tarjeta)] bg-superficie transition-[box-shadow] duration-200 ease-salida ${
        destino ? "ring-2 ring-acento/70" : "ring-1 ring-linea"
      }`}
    >
      <div className="flex items-center gap-2 rounded-t-[var(--radius-tarjeta)] border-b border-linea bg-hueso/50 py-2 pr-2 pl-3 sm:pl-4">
        <span className="titulo-display grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] bg-tinta pt-px text-lg leading-none text-sobre-tinta">
          {letra}
        </span>
        <Icono aria-hidden className="size-4 shrink-0 text-tenue" />
        <label htmlFor={id("nombre")} className="sr-only">
          Nombre del bloque {letra}
        </label>
        <input
          id={id("nombre")}
          value={bloque.nombre}
          onChange={(e) => alCambiar("nombre", e.target.value)}
          maxLength={60}
          className="h-8 min-w-0 flex-1 rounded-[var(--radius-control)] border border-transparent bg-transparent px-1.5 text-[0.9375rem] font-semibold transition-[border-color,background-color] duration-150 hover:border-linea focus:border-acento focus:bg-superficie focus:outline-none"
        />
        {bloque.nombre.trim() !== ETIQUETA_BLOQUE[bloque.tipo] && (
          <span className="etiqueta hidden shrink-0 sm:inline">{ETIQUETA_BLOQUE[bloque.tipo]}</span>
        )}
        <MenuAcciones etiqueta={`Acciones del bloque ${letra}`}>
          <GrupoMenu titulo="Tipo de bloque">
            {TIPOS_BLOQUE.map((t) => {
              const IconoTipo = ICONO_BLOQUE[t];
              return (
                <OpcionMenu key={t} icono={IconoTipo} marcada={bloque.tipo === t} alElegir={() => alCambiarTipo(t)}>
                  {ETIQUETA_BLOQUE[t]}
                </OpcionMenu>
              );
            })}
          </GrupoMenu>
          <GrupoMenu>
            <OpcionMenu icono={ArrowUp} alElegir={() => alMover(-1)} disabled={indice === 0}>Subir bloque</OpcionMenu>
            <OpcionMenu icono={ArrowDown} alElegir={() => alMover(1)} disabled={indice === total - 1}>Bajar bloque</OpcionMenu>
          </GrupoMenu>
          <GrupoMenu>
            <OpcionMenu icono={Trash2} alElegir={alQuitar} peligro>Quitar bloque</OpcionMenu>
          </GrupoMenu>
        </MenuAcciones>
      </div>

      {porRondas && (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-1 border-b border-linea px-3 py-2.5 sm:px-4">
          <div className="w-24">
            <label htmlFor={id("rondas")} className="etiqueta mb-1 block">
              Rondas
            </label>
            <input
              id={id("rondas")}
              value={bloque.rondas}
              onChange={(e) => alCambiar("rondas", e.target.value)}
              inputMode="numeric"
              className={`${claseCompacta} cifra`}
            />
          </div>
          <div className="w-32">
            <label htmlFor={id("descanso")} className="etiqueta mb-1 block">
              Descanso por ronda
            </label>
            <div className="relative">
              <input
                id={id("descanso")}
                value={bloque.descanso_segundos}
                onChange={(e) => alCambiar("descanso_segundos", e.target.value)}
                inputMode="numeric"
                className={`${claseCompacta} cifra pr-8`}
              />
              <span aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-xs text-tenue">
                s
              </span>
            </div>
          </div>
          <p className="min-w-48 flex-1 pb-2 text-xs text-tenue">{AYUDA_BLOQUE[bloque.tipo]}</p>
        </div>
      )}

      {bloque.ejercicios.length > 0 ? (
        <DndContext
          id={idDnd}
          sensors={sensores}
          collisionDetection={closestCenter}
          modifiers={[soloVertical]}
          onDragEnd={alSoltar}
          accessibility={{
            announcements: anunciosDnd((id) => {
              const e = bloque.ejercicios.find((x) => x.clave === id);
              return e ? infoDe(e.ejercicio_id).nombre : "el ejercicio";
            }),
            screenReaderInstructions: instruccionesDnd,
          }}
        >
          <SortableContext items={bloque.ejercicios.map((e) => e.clave)} strategy={verticalListSortingStrategy}>
            {/* Fila ancha: las columnas se nombran una vez aquí, no en cada ejercicio. */}
            <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_auto_2rem] gap-x-3 border-b border-linea px-4 py-1.5 @2xl:grid">
              <span className="etiqueta">Ejercicio</span>
              <span className={`etiqueta grid ${COLUMNAS_PRESCRIPCION} gap-2`}>
                <span>{porRondas ? "" : "Series"}</span>
                <span>Repeticiones</span>
                <span>Peso</span>
                <span>{porRondas ? "" : "Descanso"}</span>
              </span>
            </div>
            <ol className="divide-y divide-linea">
              {bloque.ejercicios.map((e, i) => {
                const info = infoDe(e.ejercicio_id);
                return (
                  <FilaEjercicio
                    key={e.clave}
                    ejercicio={e}
                    codigo={`${letra}${i + 1}`}
                    nombre={info.nombre}
                    musculos={info.musculos}
                    resaltados={info.resaltados}
                    aviso={info.aviso}
                    porRondas={porRondas}
                    rondas={bloque.rondas}
                    primero={i === 0}
                    ultimo={i === bloque.ejercicios.length - 1}
                    alCambiar={(campo, valor) => alCambiarEjercicio(i, campo, valor)}
                    alMover={(d) => alMoverEjercicio(i, i + d)}
                    alDuplicar={() => alDuplicarEjercicio(i)}
                    alQuitar={() => alQuitarEjercicio(i)}
                  />
                );
              })}
            </ol>
          </SortableContext>
        </DndContext>
      ) : (
        <p className="trama mx-3 my-3 rounded-[var(--radius-control)] px-4 py-5 text-center text-sm text-tenue">Este bloque aún no tiene ejercicios.</p>
      )}

      <button
        type="button"
        onClick={alAnadir}
        aria-pressed={destino}
        aria-label={destino ? undefined : `Añadir ejercicio al bloque ${letra}`}
        className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-b-[var(--radius-tarjeta)] border-t border-dashed border-linea px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${
          destino ? "bg-acento/[0.08] text-tinta" : "text-tenue hover:bg-hueso/40 hover:text-tinta"
        }`}
      >
        <Plus aria-hidden className="size-4" />
        {destino ? `Eligiendo ejercicios para ${letra}` : "Añadir ejercicio"}
      </button>
    </section>
  );
}
