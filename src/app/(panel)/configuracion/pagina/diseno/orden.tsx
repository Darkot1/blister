"use client";

import { useId } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Columns2, Eye, EyeOff, GripVertical, Lock, RectangleHorizontal } from "lucide-react";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { ETIQUETA_SECCION, type Diseno, type Seccion } from "@/lib/pagina-publica/contenido";
import { anunciosDnd, instruccionesDnd } from "@/lib/dnd-accesible";

type SeccionDiseno = Diseno["secciones"][number];

/** Orden, ancho y visibilidad de las secciones en una rejilla de dos columnas, arrastrando o con el teclado. */
export function OrdenSecciones({ secciones, alCambiar }: { secciones: SeccionDiseno[]; alCambiar: (cambio: (actual: SeccionDiseno[]) => SeccionDiseno[]) => void }) {
  const idDnd = useId();
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const cambiarSeccion = (id: SeccionDiseno["id"], cambio: Partial<SeccionDiseno>) => alCambiar((lista) => lista.map((x) => (x.id === id ? { ...x, ...cambio } : x)));

  const alSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    alCambiar((lista) => {
      const desde = lista.findIndex((s) => s.id === active.id);
      const hasta = lista.findIndex((s) => s.id === over.id);
      return desde >= 0 && hasta >= 0 ? arrayMove(lista, desde, hasta) : lista;
    });
  };

  /** Alternativa al arrastre (táctil, teclado o sin precisión): subir o bajar un puesto. */
  const mover = (id: Seccion, paso: -1 | 1) =>
    alCambiar((lista) => {
      const desde = lista.findIndex((s) => s.id === id);
      const hasta = desde + paso;
      return desde < 0 || hasta < 0 || hasta >= lista.length ? lista : arrayMove(lista, desde, hasta);
    });

  return (
  <Tarjeta className="overflow-hidden">
    <section aria-labelledby="dis-secciones">
      <CabeceraTarjeta id="dis-secciones" titulo="Orden de la página" />
      <div className="space-y-2 p-4">
        <p className="text-sm text-tenue">
          Arrastra los bloques o usa las flechas para ordenarlos. Cada uno ocupa toda la fila o media: dos mitades seguidas quedan lado a lado. El formulario también se mueve; no se puede ocultar porque el botón principal lleva a él.
        </p>
        <div className="flex items-center gap-2 rounded-2xl bg-hueso/60 px-3 py-2.5 text-sm text-tenue">
          <Lock aria-hidden className="size-4" /> Portada <span className="ml-auto text-xs">siempre arriba</span>
        </div>
        <DndContext
          id={idDnd}
          sensors={sensores}
          collisionDetection={closestCenter}
          onDragEnd={alSoltar}
          accessibility={{ announcements: anunciosDnd((id) => ETIQUETA_SECCION[id as Seccion] ?? String(id)), screenReaderInstructions: instruccionesDnd }}
        >
          <SortableContext items={secciones.map((s) => s.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-2 gap-2">
              {secciones.map((s, i) => (
                <BloqueSeccion
                  key={s.id}
                  seccion={s}
                  alSubir={i > 0 ? () => mover(s.id, -1) : undefined}
                  alBajar={i < secciones.length - 1 ? () => mover(s.id, 1) : undefined}
                  alAlternar={() => cambiarSeccion(s.id, { visible: !s.visible })}
                  alCambiarAncho={() => cambiarSeccion(s.id, { ancho: s.ancho === "completo" ? "mitad" : "completo" })}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
    </section>
  </Tarjeta>
  );
}

/** Un bloque de la rejilla: ocupa una o dos columnas, como en la página. */
function BloqueSeccion({
  seccion,
  alAlternar,
  alCambiarAncho,
  alSubir,
  alBajar,
}: {
  seccion: SeccionDiseno;
  alAlternar: () => void;
  alCambiarAncho: () => void;
  /** Sin función: ya está en el extremo. */
  alSubir?: () => void;
  alBajar?: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: seccion.id });
  // El formulario no se oculta: es adonde lleva el botón principal.
  const fija = seccion.id === "contacto";
  const visible = seccion.visible || fija;
  const nombre = ETIQUETA_SECCION[seccion.id];
  const completo = seccion.ancho === "completo";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex min-h-20 flex-col justify-between gap-2 rounded-2xl border p-2 text-sm ${completo ? "col-span-2" : ""} ${
        isDragging ? "z-10 border-acento bg-superficie shadow-flotante" : visible ? "border-linea bg-superficie" : "border-dashed border-linea bg-hueso/40 text-tenue"
      }`}
    >
      <div className="flex items-start gap-1">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Mover ${nombre}`}
          className="grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-[var(--radius-control)] text-tenue hover:bg-hueso hover:text-tinta active:cursor-grabbing"
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        <span className={`min-w-0 flex-1 pt-2.5 leading-snug ${visible ? "font-medium" : "line-through"}`}>{nombre}</span>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1">
        <button
          type="button"
          onClick={alSubir}
          disabled={!alSubir}
          aria-label={`Subir ${nombre}`}
          className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] text-tenue hover:bg-hueso hover:text-tinta disabled:opacity-30"
        >
          <ArrowUp aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          onClick={alBajar}
          disabled={!alBajar}
          aria-label={`Bajar ${nombre}`}
          className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] text-tenue hover:bg-hueso hover:text-tinta disabled:opacity-30"
        >
          <ArrowDown aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          onClick={alCambiarAncho}
          aria-label={`${nombre}: ${completo ? "ancho completo" : "media columna"}. Cambiar a ${completo ? "media columna" : "ancho completo"}`}
          title={completo ? "Ancho completo (clic para media columna)" : "Media columna (clic para ancho completo)"}
          className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-xs text-tenue hover:bg-hueso hover:text-tinta"
        >
          {completo ? <RectangleHorizontal aria-hidden className="size-3.5" /> : <Columns2 aria-hidden className="size-3.5" />}
          {completo ? "Completo" : "Mitad"}
        </button>
        {fija ? (
          <span className="px-1.5 text-xs text-tenue" title="El botón principal lleva aquí">Siempre</span>
        ) : (
          <button
            type="button"
            onClick={alAlternar}
            aria-pressed={!seccion.visible}
            aria-label={`${seccion.visible ? "Ocultar" : "Mostrar"} ${nombre}`}
            className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] text-tenue hover:bg-hueso hover:text-tinta"
          >
            {seccion.visible ? <Eye aria-hidden className="size-3.5" /> : <EyeOff aria-hidden className="size-3.5" />}
          </button>
        )}
      </div>
    </li>
  );
}
