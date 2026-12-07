"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Aviso } from "@/components/ui/aviso";
import { clasesBoton } from "@/components/ui/boton";
import { AreaTexto, Campo, Selector } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { ETIQUETA_TIPO_OBJETIVO } from "@/lib/formato";
import { enviarSolicitud, type EstadoSolicitud } from "./acciones";

type Tipo = "registro" | "contacto";

const TIPOS: { valor: Tipo; texto: string }[] = [
  { valor: "registro", texto: "Quiero entrenar" },
  { valor: "contacto", texto: "Tengo una pregunta" },
];

/**
 * Formulario de la página pública: pedir entrenar (con objetivo) o solo escribir.
 * Lo que se envía llega como solicitud al entrenador; nada se publica.
 */
export function FormularioSolicitud({ slug, entrenador }: { slug: string; entrenador: string }) {
  const [estado, enviar] = useActionState<EstadoSolicitud, FormData>(enviarSolicitud.bind(null, slug), {});
  const [tipo, setTipo] = useState<Tipo>((estado.valores?.tipo as Tipo) ?? "registro");
  const quieto = useReducedMotion();
  const v = (campo: string) => estado.valores?.[campo] ?? "";
  const e = estado.errores ?? {};
  const formulario = useRef<HTMLFormElement>(null);

  // Tras un envío con errores, el foco va al primer campo por corregir (y el lector de pantalla lo anuncia).
  useEffect(() => {
    if (!estado.errores || !Object.keys(estado.errores).length) return;
    formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [estado]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {estado.enviada ? (
        // Un momento que se ve una vez: el círculo se asienta, el visto se dibuja al terminar y el texto llega detrás.
        <m.div
          key="enviada"
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, ease: CURVA_SALIDA }}
          className="rounded-[var(--radius-elevada)] bg-hueso/50 px-6 py-10 text-center shadow-filo sm:px-8 sm:py-12"
          role="status"
        >
          <svg aria-hidden viewBox="0 0 64 64" className="mx-auto size-16 overflow-visible">
            {!quieto && (
              <m.circle
                cx="32"
                cy="32"
                r="28"
                className="fill-none stroke-exito/40 [stroke-width:2]"
                style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
                initial={{ scale: 1, opacity: 0 }}
                animate={{ scale: [1, 1.45], opacity: [0.9, 0] }}
                transition={{ duration: 0.9, delay: 0.4, ease: CURVA_SALIDA }}
              />
            )}
            <m.circle
              cx="32"
              cy="32"
              r="28"
              className="fill-exito/15"
              style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
              initial={{ scale: quieto ? 1 : 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
            />
            <m.path
              d="M21 32.5 28.5 40 43 24.5"
              className="fill-none stroke-exito [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:4]"
              initial={{ pathLength: quieto ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.2, ease: CURVA_SALIDA }}
            />
          </svg>
          <m.h2
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: CURVA_SALIDA }}
            className="titulo-display mt-5 text-[1.75rem] leading-tight"
          >
            ¡Listo, recibido!
          </m.h2>
          <m.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.38, ease: CURVA_SALIDA }}
            className="mx-auto mt-2 max-w-sm text-grafito"
          >
            {estado.repetida
              ? `Ya tenemos lo que enviaste hoy. ${entrenador} te contactará pronto; no hace falta enviarlo de nuevo.`
              : tipo === "registro"
              ? `${entrenador} revisará tu solicitud y te contactará para empezar.`
              : `${entrenador} leerá tu mensaje y te responderá pronto.`}
          </m.p>
        </m.div>
      ) : (
        <m.form
          key="formulario"
          ref={formulario}
          action={enviar}
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.18, ease: CURVA_SALIDA } }}
          className="space-y-4"
          noValidate
        >
          {/* Cada error nuevo sacude el aviso una vez: dice "algo faltó" sin tener que leerlo primero. */}
          {estado.error && (
            <m.div
              key={estado.error + JSON.stringify(estado.valores ?? {})}
              initial={{ x: 0 }}
              animate={quieto ? undefined : { x: [0, -6, 5, -3, 2, 0] }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              <Aviso>{estado.error}</Aviso>
            </m.div>
          )}

          <fieldset>
            <legend className="sr-only">¿Qué quieres hacer?</legend>
            {/* La pastilla se desliza a la opción elegida: el cambio se ve como un solo objeto que se mueve. */}
            <div className="relative grid w-full grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-1">
              <span
                aria-hidden
                className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-[var(--radius-control)] bg-tinta transition-transform duration-300 ease-salida ${
                  tipo === "contacto" ? "translate-x-full" : ""
                }`}
              />
              {TIPOS.map((t) => (
                <label
                  key={t.valor}
                  className={`relative inline-flex h-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-3 text-sm transition-[color,transform] duration-200 ease-salida active:scale-[0.97] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento ${
                    tipo === t.valor ? "font-medium text-sobre-tinta" : "text-grafito hover:text-tinta"
                  }`}
                >
                  <input type="radio" name="tipo" value={t.valor} checked={tipo === t.valor} onChange={() => setTipo(t.valor)} className="sr-only" />
                  {t.texto}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" nombre="nombres" required autoComplete="given-name" defaultValue={v("nombres")} errores={e.nombres} />
            <Campo etiqueta="Apellidos" nombre="apellidos" autoComplete="family-name" defaultValue={v("apellidos")} errores={e.apellidos} />
            <Campo etiqueta="Correo" nombre="correo" type="email" autoComplete="email" inputMode="email" defaultValue={v("correo")} errores={e.correo} />
            <Campo etiqueta="Teléfono o WhatsApp" nombre="telefono" type="tel" autoComplete="tel" inputMode="tel" defaultValue={v("telefono")} errores={e.telefono} />
          </div>
          <p className="-mt-2 text-xs text-tenue">Basta con uno de los dos para que te contacten.</p>

          {/* Lo que el entrenador necesita para empezar: llega a la ficha del alumno al aceptar la solicitud. */}
          <AnimatePresence initial={false}>
            {tipo === "registro" && (
              <m.div
                key="registro"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: quieto ? 0 : 0.26, ease: CURVA_SALIDA }}
                className="-mx-1 space-y-4 overflow-hidden px-1"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    etiqueta="Fecha de nacimiento"
                    nombre="fecha_nacimiento"
                    type="date"
                    autoComplete="bday"
                    max={new Date().toISOString().slice(0, 10)}
                    defaultValue={v("fecha_nacimiento")}
                    errores={e.fecha_nacimiento}
                  />
                  <Selector
                    etiqueta="¿Qué te gustaría lograr?"
                    nombre="objetivo"
                    defaultValue={v("objetivo")}
                    errores={e.objetivo}
                    opciones={[{ valor: "", texto: "Elige uno (opcional)" }, ...Object.entries(ETIQUETA_TIPO_OBJETIVO).map(([valor, texto]) => ({ valor, texto }))]}
                  />
                </div>
                <AreaTexto
                  etiqueta="Lesiones, dolores o condiciones de salud (opcional)"
                  nombre="lesiones"
                  rows={2}
                  maxLength={500}
                  placeholder="Ej.: me operaron la rodilla derecha hace 2 años, a veces me duele la espalda baja…"
                  defaultValue={v("lesiones")}
                  errores={e.lesiones}
                />
              </m.div>
            )}
          </AnimatePresence>

          <AreaTexto
            etiqueta={tipo === "registro" ? "Cuéntale algo más (opcional)" : "Tu mensaje"}
            nombre="mensaje"
            rows={tipo === "registro" ? 3 : 4}
            maxLength={1000}
            placeholder={tipo === "registro" ? "Experiencia previa, horarios que te sirven, dónde prefieres entrenar…" : "¿Qué te gustaría saber?"}
            defaultValue={v("mensaje")}
            errores={e.mensaje}
          />

          {/* Trampa para bots: invisible y fuera del orden de tabulación; una persona no la llena. */}
          <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
            <label>
              Sitio web
              <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          {/* Autorización expresa (Ley 1581 de 2012): el mensaje puede traer lesiones u otros datos de salud. */}
          <div>
            <label className="flex items-start gap-2.5 text-sm text-grafito">
              <input
                type="checkbox"
                name="autoriza"
                value="si"
                required
                defaultChecked={v("autoriza") === "si"}
                aria-invalid={Boolean(e.autoriza?.length)}
                aria-describedby={e.autoriza?.length ? "autoriza-error" : undefined}
                className="mt-0.5 size-4 shrink-0 accent-acento"
              />
              <span>
                Autorizo a {entrenador} y a Blister Fitness a tratar mis datos, incluidos los de salud que comparta, para contactarme y
                planear mi entrenamiento, según la{" "}
                <Link href="/privacidad" target="_blank" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
                  política de privacidad
                </Link>
                .
              </span>
            </label>
            {e.autoriza?.length ? (
              <p id="autoriza-error" className="mt-1.5 text-sm text-peligro">
                {e.autoriza[0]}
              </p>
            ) : null}
          </div>

          <BotonEnviar>{tipo === "registro" ? "Enviar solicitud" : "Enviar mensaje"}</BotonEnviar>
          <p className="text-center text-xs text-tenue">Tus datos solo los verá {entrenador}.</p>
        </m.form>
      )}
    </AnimatePresence>
  );
}

/**
 * Enviar: mientras viaja, el texto se funde (con un poco de desenfoque, para que el cambio se lea como uno
 * solo) con "Enviando…" y un indicador que gira. El ancho no cambia: el botón es de toda la fila.
 */
function BotonEnviar({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={clasesBoton("primario", "group h-12 w-full text-[0.95rem] disabled:opacity-80")}>
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={pending ? "enviando" : "enviar"}
          initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
          transition={{ duration: 0.2, ease: CURVA_SALIDA }}
          className="inline-flex items-center gap-2"
        >
          {pending ? (
            <>
              <LoaderCircle aria-hidden className="size-4 animate-spin" /> Enviando…
            </>
          ) : (
            <>
              {children} <ArrowRight aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:translate-x-0.5" />
            </>
          )}
        </m.span>
      </AnimatePresence>
    </button>
  );
}
