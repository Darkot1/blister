"use client";

import { ArrowLeft, PlugZap } from "lucide-react";
import { AGENTES, LIDER, type Agente } from "@/lib/agentes/catalogo";
import { Boton } from "@/components/ui/boton";
import { CabeceraTarjeta, Lista, Tarjeta } from "@/components/ui/tarjeta";
import { type AlumnoJunta, type Puestos, puestoDe } from "./estado-oficina";
import { Pregunta } from "./junta";

/** Trazo fijo sobre el tinte del agente: la tinta cálida del tema claro. */
export const TRAZO_AGENTE = "#171512";

export function IconoAgente({ agente, grande = false }: { agente: Agente; grande?: boolean }) {
  const Icono = agente.icono;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center ${grande ? "size-12 rounded-[var(--radius-tarjeta)]" : "size-9 rounded-[var(--radius-control)]"}`}
      // Tinte claro con trazo oscuro fijo, como el avatar: se lee igual en los dos temas.
      style={{ background: agente.tinte, color: TRAZO_AGENTE }}
    >
      <Icono className={grande ? "size-5" : "size-4"} />
    </span>
  );
}

export function Equipo({ puestos, alElegir }: { puestos: Puestos; alElegir: (agente: string) => void }) {
  return (
    <Tarjeta>
      <CabeceraTarjeta titulo="Equipo" />
      <Lista>
        {[LIDER, ...AGENTES].map((a) => {
          const puesto = puestoDe(puestos, a.id);
          return (
            <li key={a.id}>
              <button type="button" onClick={() => alElegir(a.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-hueso/40">
                <IconoAgente agente={a} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{a.nombre}</span>
                  <span className="block truncate text-sm text-tenue">{a.rol}</span>
                </span>
                <span className="etiqueta shrink-0">{a.id === LIDER.id ? "Su oficina" : puesto ? `Puesto ${puesto.numero}` : "Sin puesto"}</span>
              </button>
            </li>
          );
        })}
      </Lista>
    </Tarjeta>
  );
}

export function Detalle({
  agente,
  alumnos,
  puesto,
  hayLibre,
  alVolver,
  alColocar,
  alRetirar,
}: {
  agente: Agente;
  alumnos: AlumnoJunta[];
  puesto?: number;
  hayLibre: boolean;
  alVolver: () => void;
  alColocar: () => void;
  alRetirar: () => void;
}) {
  const esLider = agente.id === LIDER.id;
  return (
    <Tarjeta>
      <div className="flex items-center justify-between gap-3 border-b border-linea px-3 py-2">
        <button
          type="button"
          onClick={alVolver}
          className="group etiqueta inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.97]"
        >
          <ArrowLeft aria-hidden className="size-3.5 transition-transform duration-150 ease-salida group-hover:-translate-x-0.5" /> Equipo
        </button>
        <span className="inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium">
          <PlugZap aria-hidden className="size-3 text-exito" /> Conectado
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-center gap-3">
          <IconoAgente agente={agente} grande />
          <div className="min-w-0">
            <h2 className="titulo-display text-[1.75rem] leading-none">{agente.nombre}</h2>
            <p className="mt-1 text-sm text-tenue">{esLider ? "En su oficina" : puesto ? `Puesto ${puesto}` : "Sin puesto"} · {agente.cualidad}</p>
          </div>
        </div>
        <p className="mt-4 text-grafito">{agente.descripcion}</p>

        <h3 className="etiqueta mt-5">Habilidades</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {agente.habilidades.map((h) => (
            <span key={h} className="rounded-[var(--radius-chip)] bg-hueso px-2 py-1 text-sm text-grafito">
              {h}
            </span>
          ))}
        </div>

        <h3 className="etiqueta mt-5">Puede ayudarte a</h3>
        <ul className="mt-2 space-y-1.5 text-sm">
          {agente.tareas.map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1 shrink-0 bg-tenue" />
              {t}
            </li>
          ))}
        </ul>

        {/* Plegado: es largo y sirve para confiar en sus respuestas, no para usarlo a diario. */}
        <details className="plegable group mt-5 rounded-[var(--radius-tarjeta)] ring-1 ring-linea">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] px-4 py-2.5 text-sm font-semibold text-grafito transition-colors duration-150 hover:bg-hueso/40 hover:text-tinta [&::-webkit-details-marker]:hidden">
            Cómo decide
            <span aria-hidden className="cifra text-tenue transition-transform duration-200 ease-salida group-open:rotate-45">+</span>
          </summary>
          <ul className="space-y-2 border-t border-linea px-4 pt-3 pb-3 text-sm text-grafito">
            {agente.criterio.map((c) => (
              <li key={c} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1 shrink-0 bg-tenue" />
                {c}
              </li>
            ))}
          </ul>
        </details>

        <Pregunta key={agente.id} agente={agente} alumnos={alumnos} />

        {!esLider && (
          <div className="mt-5 flex flex-wrap gap-2">
            {puesto ? (
              <Boton variante="secundario" onClick={alRetirar}>
                Retirar del puesto
              </Boton>
            ) : (
              <Boton variante="secundario" onClick={alColocar} disabled={!hayLibre}>
                {hayLibre ? "Sentar en un puesto libre" : "No hay puestos libres"}
              </Boton>
            )}
          </div>
        )}
      </div>
    </Tarjeta>
  );
}
