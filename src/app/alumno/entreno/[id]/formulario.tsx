"use client";

import { useActionState } from "react";
import { PlayCircle } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Selector, claseControl } from "@/components/ui/campo";
import { prescripcion, videoSeguro } from "@/lib/alumno/plan-hoy";
import type { MiEntreno } from "@/lib/supabase/tipos-bd";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { guardarMiEntreno } from "../../acciones";

const inicial: EstadoFormulario = {};
const decimal = (valor: number | null) => (valor === null ? "" : String(valor).replace(".", ","));

const OPCIONES_RPE = [
  { valor: "", texto: "Sin decir" },
  ...Array.from({ length: 10 }, (_, i) => ({ valor: String(i + 1), texto: `${i + 1}${i === 0 ? " · muy fácil" : i === 9 ? " · al máximo" : ""}` })),
];

/** Repeticiones que le sobraban (0 a 4 o más); se guarda como esfuerzo 10 − eso. */
const OPCIONES_MAS = [
  { valor: "", texto: "–" },
  { valor: "0", texto: "0" },
  { valor: "1", texto: "1" },
  { valor: "2", texto: "2" },
  { valor: "3", texto: "3" },
  { valor: "4", texto: "4+" },
];
const masDe = (rpe: number | null) => (rpe === null ? "" : String(Math.min(4, Math.max(0, Math.round(10 - rpe)))));

/** Series del entreno: peso, repeticiones y si la hizo. "Guardar" deja seguir; "Terminar" lo cierra. */
export function FormularioEntreno({ entreno }: { entreno: MiEntreno }) {
  const [estado, accion] = useActionState(guardarMiEntreno.bind(null, entreno.id), inicial);
  const v = estado.valores;

  return (
    <form action={accion} className="mt-4 space-y-3" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      {estado.ok && <Aviso tipo="exito">Guardado. Puedes seguir apuntando.</Aviso>}

      {entreno.ejercicios.length > 0 && (
        <p className="text-xs text-tenue">
          En «¿Más?» marca cuántas repeticiones más podías hacer en esa serie (0 si no podías ni una). Con eso tu entrenador
          sabe cuándo subirte el peso.
        </p>
      )}

      {entreno.ejercicios.length === 0 && (
        <p className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 text-sm text-tenue ring-1 ring-linea">Este día no tiene ejercicios.</p>
      )}

      {entreno.ejercicios.map((e) => {
        const video = videoSeguro(e.video_url);
        const linea = e.prescripcion ? prescripcion(e.prescripcion) : null;
        const repsPlan = e.prescripcion?.repeticiones?.trim() || undefined;
        return (
          <fieldset key={e.id} className="rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea">
            <div className="flex items-start justify-between gap-3">
              <legend className="font-medium">{e.nombre}</legend>
              {video && (
                <a href={video} target="_blank" rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-sm text-grafito underline-offset-2 hover:text-tinta hover:underline">
                  <PlayCircle aria-hidden className="size-4" /> Video
                </a>
              )}
            </div>
            {linea && <p className="cifra mt-0.5 text-sm text-tinta">Plan: {linea}</p>}
            {e.prescripcion?.notas && <p className="mt-1 text-sm whitespace-pre-line text-grafito">{e.prescripcion.notas}</p>}

            <div className="mt-3 grid grid-cols-[auto_1fr_1fr_4.25rem_auto] items-center gap-x-2 gap-y-2 text-sm">
              <span aria-hidden className="text-xs text-tenue">Serie</span>
              <span aria-hidden className="text-xs text-tenue">Peso ({e.series[0]?.unidad_peso ?? "kg"})</span>
              <span aria-hidden className="text-xs text-tenue">Reps</span>
              <span aria-hidden className="text-xs text-tenue">¿Más?</span>
              <span aria-hidden className="text-xs text-tenue">Hecha</span>
              {e.series.map((s) => (
                <Fila key={s.id} serie={s} ejercicio={e.nombre} repsPlan={repsPlan} valores={v} />
              ))}
            </div>
          </fieldset>
        );
      })}

      <div className="space-y-4 rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea">
        <Selector etiqueta="¿Qué tan duro fue? (1 a 10)" nombre="rpe" opciones={OPCIONES_RPE}
          defaultValue={v?.rpe ?? (entreno.rpe !== null ? String(entreno.rpe) : "")} />
        <AreaTexto etiqueta="¿Algo que deba saber tu entrenador?" nombre="comentario" maxLength={1000}
          placeholder="Por ejemplo: me molestó la rodilla en la última serie"
          defaultValue={v?.comentario ?? entreno.comentario ?? ""} />
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <BotonEnvio variante="secundario" textoPendiente="Guardando…">Guardar</BotonEnvio>
        <BotonEnvio name="terminar" value="1" textoPendiente="Guardando…">Terminar entreno</BotonEnvio>
      </div>
    </form>
  );
}

function Fila({
  serie,
  ejercicio,
  repsPlan,
  valores,
}: {
  serie: MiEntreno["ejercicios"][number]["series"][number];
  ejercicio: string;
  repsPlan: string | undefined;
  valores: Record<string, string> | undefined;
}) {
  const nombre = `${ejercicio}, serie ${serie.numero_serie}`;
  return (
    <>
      <input type="hidden" name="serie" value={serie.id} />
      <span className="cifra w-8 text-center text-grafito">{serie.numero_serie}</span>
      <input name={`peso-${serie.id}`} inputMode="decimal" aria-label={`Peso, ${nombre}`} className={`${claseControl} cifra`}
        defaultValue={valores ? valores[`peso-${serie.id}`] ?? "" : decimal(serie.peso)} />
      <input name={`reps-${serie.id}`} inputMode="numeric" aria-label={`Repeticiones, ${nombre}`} className={`${claseControl} cifra`}
        placeholder={repsPlan} defaultValue={valores ? valores[`reps-${serie.id}`] ?? "" : serie.repeticiones ?? ""} />
      <select name={`mas-${serie.id}`} aria-label={`Repeticiones que te sobraban, ${nombre}`} className={`${claseControl} cifra px-2`}
        defaultValue={valores ? valores[`mas-${serie.id}`] ?? "" : masDe(serie.rpe)}>
        {OPCIONES_MAS.map((o) => (
          <option key={o.valor} value={o.valor}>{o.texto}</option>
        ))}
      </select>
      <input type="checkbox" name={`hecha-${serie.id}`} aria-label={`Hecha, ${nombre}`} className="mx-auto size-5 accent-[var(--color-acento)]"
        defaultChecked={valores ? valores[`hecha-${serie.id}`] === "on" : serie.completada} />
    </>
  );
}
