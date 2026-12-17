"use client";

import { useState } from "react";
import { Database, NotebookPen, Send, Sparkles, TriangleAlert } from "lucide-react";
import { m } from "motion/react";
import { LIDER, agentePorId, type Agente } from "@/lib/agentes/catalogo";
import { type Junta, type Paso } from "@/lib/agentes/juntas";
import { Boton } from "@/components/ui/boton";
import { BuscadorOpciones } from "@/components/ui/buscador-opciones";
import { Dialogo } from "@/components/ui/dialogo";
import { APARECE, PULSO, RITMO_PULSO, useBucle } from "@/components/ui/movimiento";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { preguntarAgente } from "./acciones";
import { AccionesJunta, DecisionLider, PropuestaRutina } from "./propuesta";
import { TRAZO_AGENTE } from "./equipo";
import { type AlumnoJunta } from "./estado-oficina";

export function PanelJunta({ junta, paso, alSaltar, alTerminar }: { junta: Junta; paso: number; alSaltar: () => void; alTerminar: () => void }) {
  const bucle = useBucle();
  const vistos = junta.guion.slice(0, paso);
  const terminada = paso >= junta.guion.length;
  const acciones = vistos.flatMap((p) => (p.tipo === "informa" ? [p.encargo.accion] : []));
  const sinCubrir = junta.guion.filter((p) => p.tipo === "delega" && !p.presente).length;
  const hayResultado = terminada && Boolean(junta.caso.decision.titulo);
  // El resultado se lee en un modal amplio, que se abre solo al terminar; cerrarlo no termina la junta.
  const [cerrado, setCerrado] = useState(false);

  return (
    <Tarjeta>
      <CabeceraTarjeta
        titulo={`Junta · ${junta.caso.titulo}`}
        accion={
          !terminada && (
            <button
              type="button"
              onClick={alSaltar}
              className="h-8 rounded-[var(--radius-control)] px-2.5 text-sm text-tenue transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.97]"
            >
              Saltar al final
            </button>
          )
        }
      />
      <div className="p-5">
        <p className="etiqueta">{junta.caso.alumno}</p>
        <p className="mt-0.5 text-grafito">{junta.caso.contexto}</p>
        {junta.consulta === "fallo" && (
          <p role="status" className="mt-3 flex gap-2 rounded-[var(--radius-control)] border border-l-[3px] border-aviso/30 border-l-aviso bg-aviso/[0.06] px-3 py-2.5 text-sm text-aviso">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              {junta.aviso} Vuelve a convocar la junta cuando quieras.
            </span>
          </p>
        )}

        {hayResultado && (
          <div className="mt-4 rounded-[var(--radius-tarjeta)] bg-panel p-4 text-white">
            <p className="font-mono text-[11px] tracking-[0.06em] text-white/60 uppercase">Propuesta del líder</p>
            <p className="titulo-display mt-1.5 text-[1.5rem] leading-[0.95]">{junta.caso.decision.titulo}</p>
            <Boton className="mt-3 w-full" onClick={() => setCerrado(false)}>
              <NotebookPen aria-hidden className="size-4" /> Ver resultado
            </Boton>
          </div>
        )}
        {terminada && (
          <Boton variante="secundario" className="mt-3 w-full" onClick={alTerminar}>
            Volver a los puestos
          </Boton>
        )}

        {terminada && <h3 className="etiqueta mt-5">Cómo se llegó</h3>}
        <ol aria-live="polite" className={`space-y-3 border-l border-linea pl-4 ${terminada ? "mt-2 max-h-72 overflow-y-auto pr-1" : "mt-4"}`}>
          {vistos.map((p, i) => (
            <m.li key={i} {...APARECE}>
              <Evento paso={p} alumno={junta.caso.alumno} />
            </m.li>
          ))}
          {junta.consulta === "pendiente" && (vistos.at(-1)?.tipo === "trabajan" || vistos.at(-1)?.tipo === "convoca") && (
            <m.li {...APARECE} className="flex items-center gap-2 text-sm text-tenue">
              <m.span aria-hidden animate={bucle ? PULSO : undefined} transition={RITMO_PULSO} className="shrink-0 text-acento">
                <Sparkles className="size-4" />
              </m.span>
              {vistos.at(-1)?.tipo === "convoca" && !junta.caso.encargos.length ? "El líder está leyendo el caso y repartiéndolo…" : "Los agentes están pensando con IA…"}
            </m.li>
          )}
        </ol>
      </div>

      <Dialogo abierto={hayResultado && !cerrado} alCerrar={() => setCerrado(true)} titulo={`Junta · ${junta.caso.alumno}`} amplio>
        <p className="text-grafito">{junta.caso.contexto}</p>
        <DecisionLider caso={junta.caso} modelos={junta.modelos} acciones={acciones} sinCubrir={sinCubrir} />
        {junta.caso.rutina && <PropuestaRutina rutina={junta.caso.rutina} alumno={junta.caso.alumno} />}
        {junta.consulta === "lista" && <AccionesJunta caso={junta.caso} alumnoId={junta.alumnoId ?? null} juntaId={junta.juntaId ?? null} />}
        {junta.caso.encargos.length > 0 && (
          <>
            <h3 className="etiqueta mt-5">Lo que respondió cada agente</h3>
            <ul className="mt-2 space-y-3 border-l border-linea pl-4">
              {junta.caso.encargos.map((e, i) => (
                <li key={i}>
                  <Evento paso={{ tipo: "informa", encargo: e }} alumno={junta.caso.alumno} />
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-linea pt-4">
          <Boton variante="secundario" onClick={() => setCerrado(true)}>
            Cerrar
          </Boton>
          <Boton
            variante="secundario"
            onClick={() => {
              setCerrado(true);
              alTerminar();
            }}
          >
            Volver a los puestos
          </Boton>
        </div>
      </Dialogo>
    </Tarjeta>
  );
}

export function Evento({ paso, alumno }: { paso: Paso; alumno: string }) {
  if (paso.tipo === "convoca")
    return (
      <Linea agente={LIDER}>
        Convoco a la junta por <span className="text-tinta">{alumno}</span>. Reparto el caso.
      </Linea>
    );
  if (paso.tipo === "delega") {
    const a = agentePorId(paso.encargo.agente)!;
    if (!paso.presente)
      return (
        <p className="flex gap-2 text-sm text-aviso">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            Nadie cubre «{a.rol.toLowerCase()}». Sienta a {a.nombre} en un puesto para revisarlo.
          </span>
        </p>
      );
    return (
      <Linea agente={LIDER}>
        <span className="text-tinta">{a.nombre}</span>, {paso.encargo.tarea.charAt(0).toLowerCase() + paso.encargo.tarea.slice(1)}
      </Linea>
    );
  }
  if (paso.tipo === "trabajan")
    return (
      <p className="flex items-center gap-2 text-sm text-tenue">
        <Database aria-hidden className="size-4 shrink-0" /> El equipo consulta la base de datos…
      </p>
    );
  if (paso.tipo === "informa")
    return (
      <Linea agente={agentePorId(paso.encargo.agente)!}>
        {paso.encargo.hallazgo}
        {(paso.encargo.detalle || paso.encargo.accion) && (
          <details className="group mt-1">
            <summary className="cursor-pointer text-xs font-medium text-tenue hover:text-tinta">Ver respuesta completa</summary>
            {paso.encargo.detalle && <span className="mt-1.5 block whitespace-pre-line">{paso.encargo.detalle}</span>}
            {paso.encargo.accion && (
              <span className="mt-1.5 block">
                <span className="font-medium text-tinta">Propone:</span> {paso.encargo.accion}
              </span>
            )}
          </details>
        )}
      </Linea>
    );
  return <Linea agente={LIDER}>Con esto sobre la mesa, esta es mi propuesta.</Linea>;
}

function Linea({ agente, children }: { agente: Agente; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 text-sm">
      <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-[var(--radius-chip)]" style={{ background: agente.tinte, color: TRAZO_AGENTE }}>
        <agente.icono className="size-3" />
      </span>
      {/* div y no p: la respuesta completa (details) va dentro, y un párrafo no puede contenerla. */}
      <div className="min-w-0 text-grafito">
        <span className="sr-only">{agente.nombre}: </span>
        {children}
      </div>
    </div>
  );
}

/**
 * Pregunta directa a un agente: una consulta con IA desde su especialidad. Con un alumno elegido, el
 * agente lee sus datos de la app (sin nombre ni contacto). Solo se muestra la última respuesta.
 */
export function Pregunta({ agente, alumnos }: { agente: Agente; alumnos: AlumnoJunta[] }) {
  const [alumnoId, setAlumnoId] = useState("");
  const [pregunta, setPregunta] = useState("");
  const [respuesta, setRespuesta] = useState<{ texto: string; modelo?: string; error?: boolean } | null>(null);
  const [pensando, setPensando] = useState(false);
  const bucle = useBucle();

  const enviar = async () => {
    const texto = pregunta.trim();
    if (!texto || pensando) return;
    setPensando(true);
    setRespuesta(null);
    try {
      const r = await preguntarAgente(agente.id, texto, alumnoId || null);
      setRespuesta(r.ok ? { texto: r.texto, modelo: r.modelo } : { texto: r.error, error: true });
    } catch {
      setRespuesta({ texto: "No se pudo consultar al agente.", error: true });
    } finally {
      setPensando(false);
    }
  };

  const alumno = alumnos.find((a) => a.id === alumnoId);
  return (
    <div className="mt-5 space-y-2">
      <BuscadorOpciones
        etiqueta="Sobre qué alumno (opcional)"
        nombre={`alumno-${agente.id}`}
        valor={alumnoId}
        alCambiar={(id) => {
          setAlumnoId(id);
          setRespuesta(null);
        }}
        marcador="Busca por nombre"
        vacio={alumnos.length ? "Ningún alumno activo con ese nombre." : "Aún no tienes alumnos activos."}
        opciones={alumnos.map((a) => ({ valor: a.id, texto: a.nombre, detalle: a.detalle }))}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
        className="flex items-center gap-2 rounded-[var(--radius-control)] border border-linea-fuerte/80 bg-fondo/40 py-1 pr-1 pl-3.5 transition-[border-color,box-shadow] duration-150 ease-salida hover:border-linea-fuerte focus-within:border-acento focus-within:ring-[3px] focus-within:ring-acento/20"
      >
        <input name="pregunta"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          maxLength={600}
          aria-label={`Pregúntale a ${agente.nombre}`}
          placeholder={alumno ? `¿Qué le recomiendas a ${alumno.nombre.split(" ")[0]}?` : agente.ejemplos[0]}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-tenue"
        />
        <button
          type="submit"
          disabled={!pregunta.trim() || pensando}
          aria-label="Enviar pregunta"
          className="grid size-8 shrink-0 place-items-center rounded-[calc(var(--radius-control)-2px)] bg-acento text-sobre-acento transition-[opacity,transform] duration-150 ease-salida active:scale-[0.94] disabled:opacity-40 disabled:active:scale-100"
        >
          <Send aria-hidden className="size-3.5" />
        </button>
      </form>
      <div aria-live="polite">
        {pensando && (
          <p className="mt-3 flex items-center gap-2 text-sm text-tenue">
            <m.span aria-hidden animate={bucle ? PULSO : undefined} transition={RITMO_PULSO} className="text-acento">
              <Sparkles className="size-4" />
            </m.span>
            {agente.nombre} está pensando…
          </p>
        )}
        {respuesta && (
          <m.div
            {...APARECE}
            className={`mt-3 rounded-[var(--radius-control)] border border-l-[3px] px-4 py-3 text-sm ${respuesta.error ? "border-aviso/30 border-l-aviso bg-aviso/[0.06] text-aviso" : "border-linea border-l-linea-fuerte bg-hueso/50 text-grafito"}`}
          >
            <p className="whitespace-pre-line">{respuesta.texto}</p>
            {respuesta.modelo && (
              <p className="mt-2 text-xs text-tenue">
                Con IA ({respuesta.modelo}){alumno ? `, con los datos de ${alumno.nombre.split(" ")[0]}` : ""}: es una sugerencia, tú decides.
              </p>
            )}
          </m.div>
        )}
      </div>
      {!respuesta && !pensando && (
        <p className="etiqueta">
          {alumno
            ? "Le llegan los datos del alumno sin nombre ni contacto. Las notas van tal cual: evita nombres en ellas."
            : "Responde con IA (modelos gratuitos de Groq, OpenRouter y Gemini). Elige un alumno para que use sus datos."}
        </p>
      )}
    </div>
  );
}
