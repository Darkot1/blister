"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo } from "@/components/ui/campo";
import { PREGUNTAS_SALUD } from "@/lib/ingreso/cuestionario";
import type { TextosIngreso } from "@/lib/ingreso/textos";
import { enviarIngreso, type EstadoIngreso } from "./acciones";

/** Edad cumplida a hoy desde una fecha AAAA-MM-DD (null si no hay fecha válida). */
function edad(fecha: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) return null;
  const hoy = new Date();
  let anios = hoy.getFullYear() - Number(m[1]);
  if (hoy.getMonth() + 1 < Number(m[2]) || (hoy.getMonth() + 1 === Number(m[2]) && hoy.getDate() < Number(m[3]))) anios--;
  return anios;
}

export function FormularioIngreso({
  token,
  espacio,
  pideFechaNacimiento,
  menorDeEdad,
  textos,
}: {
  token: string;
  espacio: string;
  pideFechaNacimiento: boolean;
  menorDeEdad: boolean;
  textos: TextosIngreso;
}) {
  const [estado, enviar] = useActionState<EstadoIngreso, FormData>(enviarIngreso.bind(null, token), {});
  const v = (campo: string) => estado.valores?.[campo] ?? "";
  const e = estado.errores ?? {};
  const [fecha, setFecha] = useState(v("fecha_nacimiento"));
  const anios = edad(fecha);
  const menor = menorDeEdad || (anios !== null && anios < 18);
  const formulario = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.errores || !Object.keys(estado.errores).length) return;
    formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [estado]);

  if (estado.enviada) {
    return (
      <div className="py-6 text-center" role="status">
        <CheckCircle2 aria-hidden className="mx-auto size-12 text-exito" />
        <h2 className="titulo-display mt-4 text-[1.5rem] leading-tight">¡Gracias, ficha enviada!</h2>
        <p className="mx-auto mt-2 max-w-sm text-grafito">{espacio} ya tiene tus respuestas. Si algo cambia en tu salud, cuéntaselo a tu entrenador.</p>
      </div>
    );
  }

  return (
    <form ref={formulario} action={enviar} className="space-y-6" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}

      {pideFechaNacimiento && (
        <Campo
          etiqueta="Fecha de nacimiento"
          nombre="fecha_nacimiento"
          type="date"
          required
          autoComplete="bday"
          max={new Date().toISOString().slice(0, 10)}
          defaultValue={v("fecha_nacimiento")}
          onChange={(ev) => setFecha(ev.currentTarget.value)}
          errores={e.fecha_nacimiento}
        />
      )}

      <fieldset className="space-y-4">
        <legend className="font-medium text-tinta">Tu salud</legend>
        {PREGUNTAS_SALUD.map((p) => {
          const error = e[p.id]?.[0];
          return (
            <div
              key={p.id}
              role="radiogroup"
              aria-labelledby={`${p.id}-texto`}
              aria-describedby={error ? `${p.id}-error` : undefined}
              aria-invalid={Boolean(error)}
              tabIndex={error ? -1 : undefined}
              className="rounded-[var(--radius-control)] outline-none focus-visible:ring-2 focus-visible:ring-acento"
            >
              <p id={`${p.id}-texto`} className="text-sm text-grafito">
                {p.texto}
              </p>
              <div className="mt-2 flex gap-2">
                {(["si", "no"] as const).map((r) => (
                  <label
                    key={r}
                    className="inline-flex h-10 min-w-20 cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-4 text-sm ring-1 ring-linea has-[:checked]:bg-tinta has-[:checked]:font-medium has-[:checked]:text-sobre-tinta has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento"
                  >
                    <input
                      type="radio"
                      name={p.id}
                      value={r}
                      required
                      defaultChecked={v(p.id) === r}
                      className="sr-only"
                    />
                    {r === "si" ? "Sí" : "No"}
                  </label>
                ))}
              </div>
              {error && (
                <p id={`${p.id}-error`} className="mt-1.5 text-sm text-peligro">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <AreaTexto
          etiqueta="Si respondiste que sí a algo, cuéntanos un poco más (opcional)"
          nombre="detalle"
          rows={3}
          maxLength={1000}
          placeholder="Ej.: me operaron la rodilla derecha en 2024 y ya tengo alta del fisioterapeuta."
          defaultValue={v("detalle")}
          errores={e.detalle}
        />
      </fieldset>

      {menor && (
        <fieldset className="space-y-4 rounded-[var(--radius-control)] bg-hueso/60 p-4">
          <legend className="sr-only">Acudiente</legend>
          <p className="text-sm text-grafito">
            Como eres menor de edad, las autorizaciones de abajo las da tu mamá, tu papá o tu acudiente. Pídele que lea y llene esta parte.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre de quien autoriza" nombre="acudiente_nombre" required defaultValue={v("acudiente_nombre")} errores={e.acudiente_nombre} />
            <Campo
              etiqueta="Parentesco"
              nombre="acudiente_parentesco"
              required
              placeholder="Ej.: madre, padre, tío"
              defaultValue={v("acudiente_parentesco")}
              errores={e.acudiente_parentesco}
            />
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-3">
        <legend className="font-medium text-tinta">Autorizaciones</legend>
        <Casilla nombre="acepta_datos_salud" obligatoria valor={v("acepta_datos_salud")} errores={e.acepta_datos_salud}>
          {textos.datosSalud} Más detalles en la{" "}
          <Link href="/privacidad" target="_blank" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
            política de privacidad
          </Link>
          .
        </Casilla>
        <Casilla nombre="acepta_riesgos" obligatoria valor={v("acepta_riesgos")} errores={e.acepta_riesgos}>
          {textos.riesgos}
        </Casilla>
        <Casilla nombre="acepta_fotos" valor={v("acepta_fotos")} errores={e.acepta_fotos}>
          {textos.fotos} <span className="text-tenue">(Opcional.)</span>
        </Casilla>
      </fieldset>

      <BotonEnvio textoPendiente="Enviando…" className="h-12 w-full">
        Enviar ficha
      </BotonEnvio>
      <p className="text-center text-xs text-tenue">Tus respuestas solo las verá el equipo de {espacio}.</p>
    </form>
  );
}

function Casilla({
  nombre,
  obligatoria = false,
  valor,
  errores,
  children,
}: {
  nombre: string;
  obligatoria?: boolean;
  valor: string;
  errores?: string[];
  children: React.ReactNode;
}) {
  const idError = errores?.length ? `${nombre}-error` : undefined;
  return (
    <div>
      <label className="flex items-start gap-2.5 text-sm text-grafito">
        <input
          type="checkbox"
          name={nombre}
          value="si"
          required={obligatoria}
          defaultChecked={valor === "si"}
          aria-invalid={Boolean(errores?.length)}
          aria-describedby={idError}
          className="mt-0.5 size-4 shrink-0 accent-acento"
        />
        <span>{children}</span>
      </label>
      {idError && (
        <p id={idError} className="mt-1.5 text-sm text-peligro">
          {errores?.[0]}
        </p>
      )}
    </div>
  );
}
