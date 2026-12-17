"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { LIDER, type Agente } from "@/lib/agentes/catalogo";
import { Boton } from "@/components/ui/boton";
import { BuscadorOpciones } from "@/components/ui/buscador-opciones";
import { claseAreaTexto } from "@/components/ui/campo";
import { Tarjeta } from "@/components/ui/tarjeta";
import { type AlumnoJunta } from "./estado-oficina";
import { IconoAgente } from "./equipo";

/**
 * Atajos del pedido: escriben un caso de partida que el entrenador puede ajustar. Le dicen al líder qué se
 * espera (rutina, cargas, diagnóstico, agenda o mensaje) sin que haya que redactarlo desde cero.
 */
const ATAJOS = [
  { texto: "Diseñar una rutina", caso: "Diséñale una rutina nueva según su objetivo, su nivel y sus molestias." },
  { texto: "Ajustar cargas", caso: "¿Qué pesos le pongo esta semana en sus ejercicios principales y cómo progreso?" },
  { texto: "Revisar su progreso", caso: "¿Cómo va? Busca qué está funcionando, qué se estancó y por qué." },
  { texto: "Mejorar su constancia", caso: "Está faltando: ¿qué horario y qué seguimiento le propongo para que no lo deje?" },
  { texto: "Qué decirle", caso: "Prepárame un mensaje corto para contarle cómo va y motivarlo a seguir." },
];

/** Franja superior: elegir un caso y convocar. Queda arriba para que el panel lateral sea del equipo y de la propuesta. */
export function Convocar({
  alumnos,
  asistentes,
  enCurso,
  alConvocar,
}: {
  alumnos: AlumnoJunta[];
  /** Los agentes sentados: son los que van a la junta. */
  asistentes: Agente[];
  enCurso: boolean;
  alConvocar: (pedido: { alumnoId: string | null; situacion: string }) => void;
}) {
  const [alumnoId, setAlumnoId] = useState("");
  const [situacion, setSituacion] = useState("");
  // Con alumno basta (revisión general); sin alumno, hay que contar el caso.
  const hayCaso = Boolean(alumnoId) || situacion.trim().length >= 10;
  const haySentados = asistentes.length > 0;
  const listo = haySentados && !enCurso && hayCaso;
  const falta = !haySentados ? "Sienta al menos a un agente en la oficina." : !hayCaso ? "Elige un alumno o cuenta el caso." : null;
  // Un atajo reemplaza el texto solo si está vacío o si era otro atajo: nunca borra lo que escribió el entrenador.
  const esAtajo = !situacion.trim() || ATAJOS.some((a) => a.caso === situacion);

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-convocar">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-linea px-5 py-4">
          <div className="min-w-0">
            <h2 id="titulo-convocar" className="titulo-display text-[1.75rem] leading-none sm:text-[2rem]">Convocar una junta</h2>
            <p className="mt-2 text-sm text-tenue">Elige un alumno o cuenta un caso: el líder lo reparte y cada agente lo revisa con IA.</p>
          </div>
          {haySentados && (
            <div className="flex items-center gap-2.5">
              <ul aria-label="Agentes que asisten" className="flex -space-x-1.5">
                {[LIDER, ...asistentes].map((a) => (
                  <li key={a.id} title={a.nombre} className="rounded-[var(--radius-control)] ring-2 ring-superficie">
                    <IconoAgente agente={a} />
                  </li>
                ))}
              </ul>
              <p className="etiqueta cifra">{asistentes.length === 1 ? "1 agente" : `${asistentes.length} agentes`} y el líder</p>
            </div>
          )}
        </div>

        <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_12rem] xl:items-center">
          <fieldset disabled={enCurso} className="contents">
            <legend className="sr-only">Caso de la junta</legend>
            <div className="min-w-0 xl:self-start">
              <BuscadorOpciones
                etiqueta="Alumno"
                nombre="alumno"
                valor={alumnoId}
                alCambiar={setAlumnoId}
                marcador="Busca por nombre"
                vacio={alumnos.length ? "Ningún alumno activo con ese nombre." : "Aún no tienes alumnos activos."}
                opciones={alumnos.map((a) => ({ valor: a.id, texto: a.nombre, detalle: a.detalle }))}
              />
              <p className="mt-1.5 text-xs text-tenue">
                Opcional. Los agentes leen sus datos de la app sin nombre ni contacto.
              </p>
            </div>
            <div className="min-w-0 xl:self-start">
              <label htmlFor="caso-junta" className="mb-1.5 block text-sm font-medium text-grafito">
                {alumnoId ? "Qué quieres revisar (opcional)" : "El caso"}
              </label>
              <textarea
                id="caso-junta"
                value={situacion}
                onChange={(e) => setSituacion(e.target.value)}
                maxLength={600}
                rows={2}
                placeholder={alumnoId ? "Vacío = revisión general. Ej.: no sube de peso en sentadilla y le molesta la rodilla." : "Ej.: Un alumno lleva 3 semanas sin subir de peso en sentadilla y le duele la rodilla al bajar."}
                className={claseAreaTexto}
              />
              <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Atajos para el caso">
                {ATAJOS.map((a) => (
                  <button
                    key={a.texto}
                    type="button"
                    aria-pressed={situacion === a.caso}
                    disabled={!esAtajo}
                    onClick={() => setSituacion(situacion === a.caso ? "" : a.caso)}
                    className={`tactil h-7 rounded-[var(--radius-chip)] px-2.5 text-xs font-medium transition-[color,background-color,transform] duration-150 ease-salida active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${
                      situacion === a.caso ? "bg-tinta text-sobre-tinta" : "bg-hueso text-grafito hover:text-tinta"
                    }`}
                  >
                    {a.texto}
                  </button>
                ))}
                <span className="etiqueta cifra ml-auto">{situacion.length}/600</span>
              </div>
              {!alumnoId && <p className="mt-1.5 text-xs text-tenue">Sin alumno, los agentes solo saben lo que escribas aquí.</p>}
            </div>
          </fieldset>

          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center xl:flex-col xl:items-stretch">
            <Boton className="w-full sm:w-auto xl:w-full" disabled={!listo} onClick={() => alConvocar({ alumnoId: alumnoId || null, situacion })}>
              <Sparkles aria-hidden className="size-4" /> {enCurso ? "Junta en curso" : "Convocar junta"}
            </Boton>
            {!enCurso && falta && <p className="etiqueta text-center sm:text-left xl:text-center">{falta}</p>}
          </div>
        </div>
      </section>
    </Tarjeta>
  );
}
