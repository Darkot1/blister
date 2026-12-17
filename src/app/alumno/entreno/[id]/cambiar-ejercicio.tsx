"use client";

import { useState, useTransition } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Dialogo } from "@/components/ui/dialogo";
import type { MiEntreno } from "@/lib/supabase/tipos-bd";
import { cambiarMiEjercicio } from "../../acciones";

/**
 * Cambiar un ejercicio por otro que trabaja lo mismo (la máquina está ocupada, no hay ese material).
 * Las opciones las da la base: mismo tipo y músculo, y nada que cargue una lesión que el original no cargaba.
 */
export function CambiarEjercicio({
  ejercicio,
}: {
  ejercicio: MiEntreno["ejercicios"][number];
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  if (!ejercicio.equivalentes.length) return null;

  const elegir = (id: string) =>
    iniciar(async () => {
      setError(null);
      const r = await cambiarMiEjercicio(ejercicio.id, id);
      if (r.error) setError(r.error);
      else setAbierto(false);
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex shrink-0 items-center gap-1 text-sm text-grafito underline-offset-2 hover:text-tinta hover:underline"
      >
        <ArrowLeftRight aria-hidden className="size-4" /> Cambiar
      </button>
      <Dialogo
        abierto={abierto}
        alCerrar={() => !pendiente && setAbierto(false)}
        titulo={`Cambiar ${ejercicio.nombre}`}
      >
        <p className="text-sm text-grafito">
          Si no puedes hacerlo hoy, elige uno que trabaja lo mismo. Mantén las
          series y repeticiones del plan y busca un peso que te deje
          terminarlas. Tu entrenador verá el cambio.
        </p>
        {error && (
          <div className="mt-3">
            <Aviso>{error}</Aviso>
          </div>
        )}
        <ul className="mt-4 space-y-2">
          {ejercicio.equivalentes.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => elegir(o.id)}
                className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] bg-hueso/60 px-4 py-3 text-left text-sm ring-1 ring-linea hover:bg-hueso disabled:opacity-60"
              >
                <span className="font-medium">{o.nombre}</span>
                {o.original && (
                  <span className="shrink-0 text-xs text-tenue">
                    Volver al del plan
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-tenue">
          Lo que hayas escrito en este ejercicio y no guardaste se borra al
          cambiarlo.
        </p>
      </Dialogo>
    </>
  );
}
