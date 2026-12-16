"use client";

import { useActionState, useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { BotonAccion } from "@/components/ui/boton-accion";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { claseControl, claseSelector } from "@/components/ui/campo";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import {
  DIAS_SEMANA,
  DURACIONES,
  horaLegible,
  turnosEnFranja,
} from "@/lib/reservas";
import type { HorarioReservaFila } from "@/lib/supabase/tipos-bd";
import {
  agregarHorario,
  quitarHorario,
  type EstadoHorario,
} from "./reservas-acciones";

type Franja = Pick<
  HorarioReservaFila,
  "id" | "dia_semana" | "desde" | "hasta" | "duracion_minutos"
>;

/** Horas libres del entrenador para que sus alumnos reserven desde su app. */
export function TarjetaReservas({ franjas }: { franjas: Franja[] }) {
  const [estado, enviar] = useActionState<EstadoHorario, FormData>(
    agregarHorario,
    {},
  );
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) formulario.current?.reset();
  }, [estado]);

  const ordenadas = [...franjas].sort(
    (a, b) => a.dia_semana - b.dia_semana || a.desde.localeCompare(b.desde),
  );
  const error = (campo: keyof NonNullable<EstadoHorario["errores"]>) =>
    estado.errores?.[campo]?.[0] && (
      <p className="mt-1 text-xs text-peligro">{estado.errores[campo]![0]}</p>
    );

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-reservas">
        <CabeceraTarjeta id="titulo-reservas" titulo="Reservas" />
        <div className="space-y-4 p-4">
          <p className="text-sm text-tenue">
            Abre tus horas libres y tus alumnos reservan su turno desde su app,
            con al menos 3 horas de anticipación. Cada reserva queda en tu
            calendario y te avisa por Telegram si lo conectaste.
          </p>

          {ordenadas.length ? (
            <ul className="divide-y divide-linea rounded-[var(--radius-control)] ring-1 ring-linea">
              {ordenadas.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {
                        DIAS_SEMANA.find((d) => d.valor === f.dia_semana)
                          ?.nombre
                      }
                    </p>
                    <p className="cifra text-tenue">
                      {horaLegible(f.desde)} a {horaLegible(f.hasta)} ·{" "}
                      {turnosEnFranja(f.desde, f.hasta, f.duracion_minutos)}{" "}
                      turnos de {f.duracion_minutos} min
                    </p>
                  </div>
                  <BotonAccion
                    accion={() => quitarHorario(f.id)}
                    textoPendiente="Quitando…"
                    className="h-8 px-2.5"
                  >
                    <Trash2 aria-hidden className="size-4" />
                    <span className="sr-only">
                      Quitar la franja del{" "}
                      {
                        DIAS_SEMANA.find((d) => d.valor === f.dia_semana)
                          ?.nombre
                      }
                    </span>
                  </BotonAccion>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[var(--radius-control)] bg-hueso/60 p-3 text-sm text-grafito">
              Aún no abres horas. Mientras no haya ninguna, tus alumnos no ven
              la opción de reservar.
            </p>
          )}

          <form ref={formulario} action={enviar} className="space-y-3">
            {estado.error && <Aviso>{estado.error}</Aviso>}
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block text-sm">
                <span className="mb-1.5 block font-medium text-grafito">
                  Día
                </span>
                <select
                  name="dia_semana"
                  defaultValue="1"
                  className={`${claseSelector} w-full`}
                >
                  {DIAS_SEMANA.map((d) => (
                    <option key={d.valor} value={d.valor}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
                {error("dia_semana")}
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-grafito">
                  Desde
                </span>
                <input
                  type="time"
                  name="desde"
                  required
                  defaultValue="06:00"
                  step={900}
                  className={`${claseControl} w-full`}
                />
                {error("desde")}
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-grafito">
                  Hasta
                </span>
                <input
                  type="time"
                  name="hasta"
                  required
                  defaultValue="10:00"
                  step={900}
                  className={`${claseControl} w-full`}
                />
                {error("hasta")}
              </label>
              <label className="col-span-2 block text-sm">
                <span className="mb-1.5 block font-medium text-grafito">
                  Cada turno dura
                </span>
                <select
                  name="duracion_minutos"
                  defaultValue="60"
                  className={`${claseSelector} w-full`}
                >
                  {DURACIONES.map((d) => (
                    <option key={d} value={d}>
                      {d} minutos
                    </option>
                  ))}
                </select>
                {error("duracion_minutos")}
              </label>
            </div>
            <BotonEnvio variante="secundario" textoPendiente="Abriendo…">
              Abrir estas horas
            </BotonEnvio>
            {estado.ok && (
              <p className="text-sm text-exito">
                Listo, tus alumnos ya pueden reservar en esas horas.
              </p>
            )}
          </form>
        </div>
      </section>
    </Tarjeta>
  );
}
