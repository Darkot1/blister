"use client";

import { Check, LoaderCircle } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { Boton } from "@/components/ui/boton";
import { TextoCambiante } from "./animaciones";

/** Ya publicada: la barra de guardado queda a mano mientras haya cambios y confirma un momento al guardar. */
export function BarraCambios({
  visible,
  sinGuardar,
  guardando,
  deshabilitado,
  alGuardar,
}: {
  visible: boolean;
  sinGuardar: boolean;
  guardando: boolean;
  deshabilitado: boolean;
  alGuardar: () => void;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <m.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 34 }}
          className="fixed inset-x-0 bottom-[calc(var(--alto-barra-inferior)+0.75rem)] z-30 flex justify-center px-4 lg:bottom-6"
        >
          <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-[var(--radius-control)] border border-linea bg-superficie/95 py-2 pr-2 pl-5 shadow-flotante backdrop-blur-md">
            <span role="status" className="relative min-w-0 text-sm">
              <TextoCambiante clave={sinGuardar ? "pendiente" : "guardado"}>
                {sinGuardar ? (
                  <>
                    <span aria-hidden className="size-1.5 shrink-0 rounded-[var(--radius-control)] bg-aviso" /> Tienes cambios sin guardar
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-exito">
                    <Check aria-hidden className="size-4" /> Guardado
                  </span>
                )}
              </TextoCambiante>
            </span>
            <Boton type="button" disabled={deshabilitado} onClick={alGuardar}>
              <TextoCambiante clave={guardando ? "guardando" : "guardar"}>
                {guardando ? (
                  <>
                    <LoaderCircle aria-hidden className="size-4 animate-spin" /> Guardando…
                  </>
                ) : (
                  "Guardar cambios"
                )}
              </TextoCambiante>
            </Boton>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
