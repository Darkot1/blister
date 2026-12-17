"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo, claseAreaTexto, claseControl } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { ETIQUETA_MODALIDAD, MAX_METODOS } from "@/lib/pagina-publica/contenido";
import type { MetodoTrabajo } from "@/lib/supabase/tipos-bd";
import { Consejo } from "../ayudas";
import { nuevaClave } from "../modelo";
import { Bloque, type PropsPaso, claseIcono, claseOpcion } from "./comun";

const METODOS_SUGERIDOS: MetodoTrabajo[] = [
  { titulo: "Evaluación inicial", descripcion: "Antes de entrenar, medimos tu punto de partida: movilidad, fuerza, historial y objetivos." },
  { titulo: "Plan a tu medida", descripcion: "Una rutina pensada para ti, con progresión semana a semana según cómo respondes." },
  { titulo: "Seguimiento real", descripcion: "Registro cada sesión y tus mediciones para ajustar el plan con datos, no a ojo." },
];

export function PasoOferta({ b, cambiar, actualizar, errores, creando }: PropsPaso) {
  const quieto = useReducedMotion();
  const cambiarMetodo = (i: number, campo: keyof MetodoTrabajo, valor: string) =>
    actualizar((x) => ({ ...x, metodos: x.metodos.map((m, j) => (j === i ? { ...m, [campo]: valor } : m)) }));
  const moverMetodo = (i: number, dir: -1 | 1) =>
    actualizar((x) => {
      const metodos = [...x.metodos];
      [metodos[i], metodos[i + dir]] = [metodos[i + dir], metodos[i]];
      return { ...x, metodos };
    });

  return (
    <div className="space-y-6">
      <Bloque id="b-presentacion" titulo="Para quién es tu entrenamiento">
        <AreaTexto
          etiqueta="Sobre ti"
          nombre="presentacion"
          rows={6}
          maxLength={1500}
          value={b.presentacion}
          onChange={(e) => cambiar("presentacion", e.target.value)}
          placeholder="Ej.: Trabajo con adultos ocupados que quieren ganar fuerza y moverse sin dolor. Muchos llegan después de una lesión o de años sin entrenar…"
          errores={errores.presentacion}
          ayuda={`${b.presentacion.length}/1500`}
        />
        <Consejo abierto={creando}>
          <p>Tres o cuatro frases, en este orden:</p>
          <ul>
            <li><strong className="font-medium text-tinta">Con quién trabajas</strong> y qué les pasa («adultos que llevan años sin entrenar»).</li>
            <li><strong className="font-medium text-tinta">Qué consiguen contigo</strong> («ganar fuerza sin lesionarse»).</li>
            <li><strong className="font-medium text-tinta">Por qué tú</strong>: una prueba concreta (años, especialidad, cuántos alumnos).</li>
          </ul>
          <p>Escribe como hablas. Si un alumno ideal lo lee y piensa «esto es para mí», funciona.</p>
        </Consejo>
      </Bloque>

      <Bloque id="b-donde" titulo="Dónde entrenas">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-grafito">Modalidad</legend>
          <div className="flex flex-wrap gap-2">
            {[["", "Sin indicar"], ...Object.entries(ETIQUETA_MODALIDAD)].map(([valor, texto]) => (
              <label key={valor} className={claseOpcion}>
                <input type="radio" name="modalidad" value={valor} checked={b.modalidad === valor} onChange={() => cambiar("modalidad", valor)} className="sr-only" />
                {texto}
              </label>
            ))}
          </div>
        </fieldset>
        <Campo
          etiqueta="Zona"
          nombre="ubicacion"
          value={b.ubicacion}
          onChange={(e) => cambiar("ubicacion", e.target.value)}
          maxLength={80}
          placeholder="Ej.: Laureles, Medellín"
          errores={errores.ubicacion}
          ayuda="Barrio y ciudad: ayuda a que te encuentren en Google."
        />
      </Bloque>

      <Bloque id="b-metodos" titulo="Cómo trabajas" accion={<span className="text-xs tabular-nums text-tenue">{b.metodos.length}/{MAX_METODOS}</span>}>
        <p className="text-sm text-tenue">Los pasos de empezar contigo. Quitan la incertidumbre de «¿y después qué?».</p>
        {errores.metodos && <p className="text-sm text-peligro">{errores.metodos[0]}</p>}
        {/* Reordenar anima con `layout`: el editor carga ese paquete (LazyMotion domMax en editor.tsx). */}
          <ol className="space-y-3">
            <AnimatePresence initial={false}>
              {b.metodos.map((metodo, i) => (
                <m.li
                  key={metodo.clave}
                  layout={!quieto}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: quieto ? 0 : 0.24, ease: CURVA_SALIDA }}
                  className="overflow-hidden"
                >
                  <div className="space-y-2 rounded-2xl border border-linea p-3">
                    <div className="flex items-center gap-1.5">
                      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-xs font-semibold tabular-nums">{i + 1}</span>
                      <label className="sr-only" htmlFor={`metodo-${metodo.clave}`}>Título del paso {i + 1}</label>
                      <input
                        id={`metodo-${metodo.clave}`}
                        value={metodo.titulo}
                        onChange={(e) => cambiarMetodo(i, "titulo", e.target.value)}
                        maxLength={60}
                        placeholder="Título"
                        aria-invalid={Boolean(errores[`metodos.${i}.titulo`])}
                        className={`${claseControl} h-9 min-w-0`}
                      />
                      <button type="button" disabled={i === 0} onClick={() => moverMetodo(i, -1)} aria-label={`Subir paso ${i + 1}`} className={claseIcono}>
                        <ArrowUp aria-hidden className="size-4" />
                      </button>
                      <button type="button" disabled={i === b.metodos.length - 1} onClick={() => moverMetodo(i, 1)} aria-label={`Bajar paso ${i + 1}`} className={claseIcono}>
                        <ArrowDown aria-hidden className="size-4" />
                      </button>
                      <button type="button" onClick={() => cambiar("metodos", b.metodos.filter((_, j) => j !== i))} aria-label={`Eliminar paso ${i + 1}`} className={`${claseIcono} hover:bg-peligro/10 hover:text-peligro`}>
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </div>
                    <label className="sr-only" htmlFor={`metodo-desc-${metodo.clave}`}>Descripción del paso {i + 1}</label>
                    <textarea
                      id={`metodo-desc-${metodo.clave}`}
                      value={metodo.descripcion}
                      onChange={(e) => cambiarMetodo(i, "descripcion", e.target.value)}
                      maxLength={300}
                      rows={2}
                      placeholder="En qué consiste, en una o dos frases."
                      className={claseAreaTexto}
                    />
                    {errores[`metodos.${i}.titulo`] && <p className="text-xs text-peligro">{errores[`metodos.${i}.titulo`]![0]}</p>}
                  </div>
                </m.li>
              ))}
            </AnimatePresence>
          </ol>
        <div className="flex flex-wrap gap-2">
          <Boton type="button" variante="secundario" disabled={b.metodos.length >= MAX_METODOS} onClick={() => cambiar("metodos", [...b.metodos, { titulo: "", descripcion: "", clave: nuevaClave() }])}>
            <Plus aria-hidden className="size-4" /> Añadir paso
          </Boton>
          {b.metodos.length === 0 && (
            <Boton type="button" variante="fantasma" onClick={() => cambiar("metodos", METODOS_SUGERIDOS.map((m) => ({ ...m, clave: nuevaClave() })))}>
              Empezar con un ejemplo
            </Boton>
          )}
        </div>
      </Bloque>
    </div>
  );
}
