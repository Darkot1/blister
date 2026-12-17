"use client";

import { Check, RotateCcw } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useRouter } from "next/navigation";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { Boton } from "@/components/ui/boton";
import { AreaTexto } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { Tarjeta } from "@/components/ui/tarjeta";
import { numero } from "@/lib/formato";
import { reabrirSesion, terminarSesion } from "../acciones";
import { EscalaRpe } from "./escala-rpe";
import { SIN_RED } from "./series";
import type { Registro } from "./use-registro";

export function Cierre({
  sesionId,
  completada,
  rpe,
  notas,
  pendientes,
  registro,
}: {
  sesionId: string;
  completada: boolean;
  rpe: number | null;
  notas: string | null;
  pendientes: number;
  registro: Registro;
}) {
  const router = useRouter();
  const { accion, setError, pendiente } = registro;
  return (
    <AnimatePresence mode="wait" initial={false}>
      {completada ? (
        <m.div key="completada" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: CURVA_SALIDA }}>
          <Tarjeta className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-tinta text-sobre-tinta">
                <Check className="size-5" strokeWidth={2.75} />
              </span>
              <div className="min-w-0">
                <p className="titulo-display text-[1.625rem] leading-none">Sesión completada</p>
                <p className="mt-1 text-sm text-tenue">
                  {rpe !== null && <span className="cifra text-grafito">RPE {numero(rpe)}/10</span>}
                  {rpe !== null && notas ? " · " : ""}
                  {notas ?? ""}
                </p>
              </div>
            </div>
            <Boton type="button" variante="secundario" disabled={pendiente} onClick={() => accion(() => reabrirSesion(sesionId))}>
              <RotateCcw aria-hidden className="size-4" /> Reabrir
            </Boton>
          </Tarjeta>
        </m.div>
      ) : (
        <m.div key="abierta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: CURVA_SALIDA }}>
          <Tarjeta className="overflow-hidden">
            <form
              action={async (datos) => {
                try {
                  const { error: fallo } = await terminarSesion(sesionId, datos);
                  setError(fallo ?? null);
                  // Cerrada la sesión, de vuelta a la lista: ahí queda en "Hechas" y se ve qué sigue.
                  if (!fallo) router.push("/sesiones");
                } catch {
                  setError(SIN_RED);
                }
              }}
            >
              <div className="border-b border-linea px-4 py-3.5 sm:px-5">
                <p className="etiqueta">Cierre</p>
                <h2 className="titulo-display mt-1.5 text-[1.75rem] leading-none">Terminar la sesión</h2>
              </div>
              <div className="space-y-5 px-4 py-4 sm:px-5">
                <EscalaRpe />
                <AreaTexto etiqueta="Notas" nombre="notas" rows={2} placeholder="Opcional: cómo se sintió, molestias, qué ajustar la próxima vez…" />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <BotonEnvio textoPendiente="Guardando…" className="w-full sm:w-auto">
                    <Check aria-hidden className="size-4" /> Terminar sesión
                  </BotonEnvio>
                  {pendientes > 0 && (
                    <p className="text-xs text-tenue">
                      Quedan <span className="cifra">{pendientes}</span> {pendientes === 1 ? "serie" : "series"} sin marcar; se guardan como no hechas.
                    </p>
                  )}
                </div>
              </div>
            </form>
          </Tarjeta>
        </m.div>
      )}
    </AnimatePresence>
  );
}
