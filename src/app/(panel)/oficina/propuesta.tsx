"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, Check, ClipboardCopy, NotebookPen, Plus } from "lucide-react";
import { m } from "motion/react";
import { textoDeJunta, type CasoJunta, type RutinaPropuesta } from "@/lib/agentes/juntas";
import { Boton, clasesBoton } from "@/components/ui/boton";
import { APARECE } from "@/components/ui/movimiento";
import { crearBorradorRutina, guardarNotaJunta } from "./acciones";

const CUANDO: { clave: "hoy" | "semana" | "despues"; texto: string }[] = [
  { clave: "hoy", texto: "Hoy" },
  { clave: "semana", texto: "Esta semana" },
  { clave: "despues", texto: "En 2–3 semanas" },
];

/** El plan del líder agrupado en el tiempo: qué hacer hoy, esta semana y después. */
function PlanPorTiempo({ pasos }: { pasos: { cuando: "hoy" | "semana" | "despues"; texto: string }[] }) {
  return (
    <div className="mt-3 space-y-3">
      {CUANDO.map(({ clave, texto }) => {
        const suyos = pasos.filter((p) => p.cuando === clave);
        if (!suyos.length) return null;
        return (
          <div key={clave}>
            <p className="font-mono text-[11px] tracking-[0.06em] text-white/55 uppercase">{texto}</p>
            <ul className="mt-1 space-y-1.5 text-sm">
              {suyos.map((p) => (
                <li key={p.texto} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 bg-white/50" />
                  {p.texto}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/**
 * La rutina que armó el agente de Rutinas: días y ejercicios de tu biblioteca, con un botón para
 * crearla como borrador en el constructor (no se asigna a nadie hasta que tú lo hagas).
 */
export function PropuestaRutina({ rutina, alumno }: { rutina: RutinaPropuesta; alumno: string }) {
  const [creando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <m.section {...APARECE} aria-labelledby="rutina-propuesta" className="mt-4 rounded-[var(--radius-tarjeta)] border border-linea">
      <div className="border-b border-linea px-4 py-3">
        <p className="etiqueta text-acento">Rutina propuesta</p>
        <h3 id="rutina-propuesta" className="titulo-display mt-1 text-[1.5rem] leading-[0.95]">
          {rutina.nombre}
        </h3>
        {rutina.descripcion && <p className="mt-0.5 text-sm text-tenue">{rutina.descripcion}</p>}
      </div>
      <div className="max-h-80 space-y-3 overflow-y-auto px-4 py-3">
        {rutina.dias.map((d) => (
          <div key={d.nombre}>
            <p className="etiqueta text-grafito">{d.nombre}</p>
            <ul className="mt-1 divide-y divide-linea text-sm">
              {d.ejercicios.map((e, i) => (
                <li key={`${e.ejercicioId}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-1.5">
                  <span className="truncate">{e.nombre}</span>
                  <span className="cifra text-xs text-tenue">
                    {[e.series && e.repeticiones ? `${e.series}×${e.repeticiones}` : e.series ? `${e.series} series` : null, e.rir !== null ? `RIR ${e.rir}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {rutina.descartados.length > 0 && <Faltantes rutina={rutina} />}
      </div>
      <div className="space-y-2 border-t border-linea p-3">
        {error && <p className="text-sm text-peligro">{error}</p>}
        <Boton
          className="w-full"
          disabled={creando}
          onClick={() =>
            iniciar(async () => {
              setError(null);
              // Si sale bien, la acción abre el borrador en el constructor; aquí solo vuelve un error.
              const r = await crearBorradorRutina(rutina, alumno);
              setError(r?.error ?? null);
            })
          }
        >
          {creando ? "Creando borrador…" : "Crear borrador de rutina"}
        </Boton>
        <p className="text-center text-xs text-tenue">Se abre en el constructor para que la ajustes. No se asigna a nadie hasta que tú lo hagas.</p>
      </div>
    </m.section>
  );
}

/**
 * Ejercicios que la propuesta usa y no están en tu biblioteca: cada uno con un enlace para crearlo (en otra
 * pestaña, para no perder la junta). Luego se añade a mano en el borrador, que también los anota.
 */
function Faltantes({ rutina }: { rutina: RutinaPropuesta }) {
  const lista = rutina.faltantes ?? rutina.descartados.map((nombre) => ({ nombre, dia: "", prescripcion: "" }));
  return (
    <div className="rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 px-3 py-2.5">
      <p className="text-xs font-medium text-grafito">No están en tu biblioteca, así que no entran en el borrador:</p>
      <ul className="mt-1.5 space-y-1.5 text-sm">
        {lista.map((f, i) => (
          <li key={`${f.nombre}-${i}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="min-w-0">
              {f.nombre}
              {(f.dia || f.prescripcion) && <span className="text-tenue"> · {[f.dia, f.prescripcion].filter(Boolean).join(" · ")}</span>}
            </span>
            <a
              href={`/maestros/ejercicios/nuevo?nombre=${encodeURIComponent(f.nombre)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-acento underline-offset-2 hover:underline"
            >
              <Plus aria-hidden className="size-3.5" /> Crear ejercicio
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** La propuesta del líder: decisión, plan en el tiempo y preguntas. La usan la junta en curso y el historial. */
export function DecisionLider({ caso, modelos, acciones = [], sinCubrir = 0 }: { caso: CasoJunta; modelos?: string[]; acciones?: string[]; sinCubrir?: number }) {
  return (
    <m.section {...APARECE} aria-labelledby="decision-junta" className="mt-5 rounded-[var(--radius-tarjeta)] bg-panel p-4 text-white">
      <p className="font-mono text-[11px] tracking-[0.06em] text-white/60 uppercase">Propuesta del líder</p>
      <h3 id="decision-junta" className="titulo-display mt-1.5 text-[1.75rem] leading-[0.95]">
        {caso.decision.titulo}
      </h3>
      <p className="mt-1 text-sm text-white/75">{caso.decision.resumen}</p>
      {caso.decision.pasos?.length ? (
        <PlanPorTiempo pasos={caso.decision.pasos} />
      ) : (
        acciones.length > 0 && (
          <ol className="mt-3 space-y-1.5 text-sm">
            {acciones.map((a, i) => (
              <li key={a} className="flex gap-2">
                <span className="cifra text-white/50">{i + 1}.</span>
                {a}
              </li>
            ))}
          </ol>
        )
      )}
      {caso.decision.preguntas?.length ? (
        <div className="mt-4 rounded-[var(--radius-control)] border-l-[3px] border-acento bg-white/[0.06] px-3 py-2.5">
          <p className="font-mono text-[11px] tracking-[0.06em] text-white/70 uppercase">Antes de aplicarlo, necesito saber</p>
          <ul className="mt-1.5 space-y-1 text-sm text-white/85">
            {caso.decision.preguntas.map((q) => (
              <li key={q} className="flex gap-2">
                <span aria-hidden className="text-white/40">?</span>
                {q}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {sinCubrir > 0 && (
        <p className="mt-3 text-xs text-white/60">
          Faltó revisar {sinCubrir === 1 ? "una parte" : `${sinCubrir} partes`} del caso: sienta a los agentes que faltan para una decisión completa.
        </p>
      )}
      <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/60">
        {modelos?.length ? `Generado con IA (${modelos.join(", ")}): puede equivocarse. ` : ""}
        Nada cambia en el plan del alumno hasta que tú lo apruebes.
      </p>
    </m.section>
  );
}

/**
 * Lo que se puede hacer con el resultado: guardarlo en las notas del alumno, agendarle una cita o
 * copiar el plan (para mandarlo por WhatsApp, por ejemplo). La rutina tiene su propio botón.
 */
export function AccionesJunta({ caso, alumnoId, juntaId, fecha }: { caso: CasoJunta; alumnoId: string | null; juntaId: string | null; fecha?: string }) {
  const [guardando, iniciar] = useTransition();
  const [nota, setNota] = useState<{ ok?: boolean; error?: string }>({});
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoDeJunta(caso, fecha));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      // Sin permiso de portapapeles: no se copia, pero nada se rompe.
    }
  };
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap gap-2">
        {alumnoId && juntaId && (
          <Boton
            variante="secundario"
            disabled={guardando || nota.ok}
            onClick={() => iniciar(async () => setNota(await guardarNotaJunta(juntaId)))}
          >
            {nota.ok ? <Check aria-hidden className="size-4 text-exito" /> : <NotebookPen aria-hidden className="size-4" />}
            {nota.ok ? "Guardado en sus notas" : guardando ? "Guardando…" : "Guardar en notas del alumno"}
          </Boton>
        )}
        {alumnoId && (
          <Link href={`/calendario?alumno=${alumnoId}`} className={clasesBoton("secundario")}>
            <CalendarPlus aria-hidden className="size-4" /> Agendar cita
          </Link>
        )}
        <Boton variante="secundario" onClick={copiar}>
          {copiado ? <Check aria-hidden className="size-4 text-exito" /> : <ClipboardCopy aria-hidden className="size-4" />}
          {copiado ? "Copiado" : "Copiar plan"}
        </Boton>
      </div>
      {nota.error && <p className="text-sm text-peligro">{nota.error}</p>}
      {!juntaId && alumnoId && <p className="text-xs text-tenue">Esta junta no se guardó en el historial, así que no se puede pasar a sus notas. Copia el plan.</p>}
    </div>
  );
}
