"use client";

import { useActionState } from "react";
import { Aviso } from "@/components/ui/aviso";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo } from "@/components/ui/campo";
import type { MiRevisionSemanal } from "@/lib/supabase/tipos-bd";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { guardarMiRevision } from "../acciones";

const inicial: EstadoFormulario = {};

const PREGUNTAS = [
  { nombre: "sueno", titulo: "¿Cómo dormiste?", bajo: "Muy mal", alto: "Muy bien" },
  { nombre: "alimentacion", titulo: "¿Cómo comiste?", bajo: "Muy mal", alto: "Muy bien" },
  { nombre: "energia", titulo: "¿Cómo estuvo tu energía?", bajo: "Muy baja", alto: "Muy alta" },
] as const;

/** Tres preguntas del 1 al 5, peso opcional y un comentario. Se puede corregir durante la semana. */
export function FormularioRevision({ datos }: { datos: MiRevisionSemanal }) {
  const [estado, accion] = useActionState(guardarMiRevision.bind(null, datos.alumno_id), inicial);
  const previo = datos.revision;
  const valor = (clave: string, deServidor: number | string | null | undefined) =>
    estado.valores ? estado.valores[clave] ?? "" : deServidor === null || deServidor === undefined ? "" : String(deServidor);

  return (
    <form action={accion} className="mt-4 space-y-4" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}

      {PREGUNTAS.map((p) => {
        const elegido = valor(p.nombre, previo?.[p.nombre]);
        const errores = estado.errores?.[p.nombre];
        return (
          <fieldset key={p.nombre} className="rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea"
            aria-describedby={errores?.length ? `${p.nombre}-error` : undefined}>
            <legend className="sr-only">{p.titulo}</legend>
            <p aria-hidden className="font-medium">{p.titulo}</p>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name={p.nombre} value={n} defaultChecked={elegido === String(n)} className="peer sr-only" />
                  <span className="cifra grid h-11 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito transition-colors duration-150 peer-checked:bg-tinta peer-checked:text-sobre-tinta peer-focus-visible:ring-[3px] peer-focus-visible:ring-acento/40">
                    {n}
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-tenue">
              <span>1 · {p.bajo}</span>
              <span>5 · {p.alto}</span>
            </div>
            {errores?.length ? <p id={`${p.nombre}-error`} className="mt-1.5 text-sm text-peligro">{errores[0]}</p> : null}
          </fieldset>
        );
      })}

      <div className="space-y-4 rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea">
        <Campo etiqueta="Tu peso esta semana (kg, opcional)" nombre="peso" inputMode="decimal" placeholder="Por ejemplo: 72,5"
          defaultValue={valor("peso", previo?.peso_kg !== null && previo?.peso_kg !== undefined ? String(previo.peso_kg).replace(".", ",") : null)}
          errores={estado.errores?.peso} />
        <AreaTexto etiqueta="¿Algo más que contarle a tu entrenador?" nombre="comentario" maxLength={1000}
          placeholder="Cómo te sentiste, qué te costó, qué cambió en tu semana"
          defaultValue={valor("comentario", previo?.comentario)} errores={estado.errores?.comentario} />
      </div>

      <BotonEnvio className="w-full" textoPendiente="Enviando…">{previo ? "Guardar cambios" : "Enviar"}</BotonEnvio>
    </form>
  );
}
