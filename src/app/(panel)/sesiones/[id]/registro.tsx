"use client";

import { RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import type { EjercicioDeSesion } from "@/lib/entrenamiento/sesiones";
import { Cierre } from "./cierre";
import { Marcador } from "./marcador";
import { TarjetaEjercicio } from "./tarjeta-ejercicio";
import { useRegistro } from "./use-registro";

export function RegistroSesion({
  sesionId,
  completada,
  cerrada,
  rpe,
  notas,
  ejercicios,
  avisos = {},
  barra,
}: {
  /** Quién entrena y el enlace a su ficha, en el marcador fijo. */
  barra?: React.ReactNode;
  /** Aviso por ejercicio (id de sesion_ejercicios) si carga una zona con condición activa. */
  avisos?: Record<string, React.ReactNode>;
  sesionId: string;
  completada: boolean;
  /** Cancelada o "no asistió": se ve pero no se registra. */
  cerrada: string | null;
  rpe: number | null;
  notas: string | null;
  ejercicios: EjercicioDeSesion[];
}) {
  const registro = useRegistro(sesionId, ejercicios);
  const { valor, error, fallidas, guardando, reintentar } = registro;
  const quieto = Boolean(useReducedMotion());

  const series = ejercicios.flatMap((e) => e.series);
  const pendientes = series.filter((s) => !valor(s).completada).length;
  // La serie que toca ahora: la primera sin marcar, en el orden de la planilla.
  const actual = completada || cerrada ? null : (series.find((s) => !valor(s).completada)?.id ?? null);

  return (
    <div className="space-y-4">
      <Marcador ejercicios={ejercicios} registro={registro} actual={actual} cerrada={Boolean(cerrada)} barra={barra} />

      {cerrada && (
        <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-4 py-3 text-sm text-grafito">
          Esta sesión está marcada como «{cerrada}», así que no se registra. Si sí entrenó, cambia la cita en el calendario.
        </p>
      )}
      {error && (
        <Aviso>
          <span className="flex flex-wrap items-center justify-between gap-2">
            {error}
            {fallidas.size > 0 && !guardando.size && (
              <Boton type="button" variante="secundario" className="h-9" onClick={reintentar}>
                <RotateCcw aria-hidden className="size-4" /> Reintentar
              </Boton>
            )}
          </span>
        </Aviso>
      )}

      {/* Una sesión cancelada se ve pero no se edita: el fieldset desactiva todos sus controles. */}
      <fieldset disabled={Boolean(cerrada)} className="min-w-0 space-y-4">
        {ejercicios.length === 0 && (
          <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-4 py-6 text-sm text-tenue">
            Esta sesión no tiene ejercicios. Se creó sin día del plan.
          </p>
        )}

        {ejercicios.map((e, i) => (
          <TarjetaEjercicio key={e.id} e={e} i={i} sesionId={sesionId} registro={registro} actual={actual} quieto={quieto} aviso={avisos[e.id]} />
        ))}
      </fieldset>

      {!cerrada && <Cierre sesionId={sesionId} completada={completada} rpe={rpe} notas={notas} pendientes={pendientes} registro={registro} />}
    </div>
  );
}
