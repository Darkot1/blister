"use client";

import { PartyPopper } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";

/**
 * Cambio de paso: el contenido nuevo entra por el lado hacia el que se avanza y el anterior sale por el
 * contrario (adelante → entra por la derecha). `custom` lleva la dirección también a la salida.
 */
export const variantesPaso = {
  entra: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  quieto: { opacity: 1, x: 0, transition: { duration: 0.28, ease: CURVA_SALIDA } },
  sale: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: 0.16, ease: CURVA_SALIDA } }),
};

/**
 * Un texto que cambia de estado (Guardar → Guardando… → Guardado): el anterior se va hacia arriba y el
 * nuevo llega desde abajo con un poco de desenfoque, para leerse como un solo texto que cambia.
 */
export function TextoCambiante({ clave, children }: { clave: string; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={clave}
        initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
        transition={{ duration: 0.2, ease: CURVA_SALIDA }}
        className="inline-flex min-w-0 items-center gap-2"
      >
        {children}
      </m.span>
    </AnimatePresence>
  );
}

/** Recién publicada: un momento que se ve una sola vez. El icono llega con un pequeño rebote y el texto detrás. */
export function Celebracion() {
  return (
    <m.div
      role="status"
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: CURVA_SALIDA }}
      className="flex items-start gap-3.5 rounded-[var(--radius-tarjeta)] bg-exito/[0.08] p-4 ring-1 ring-exito/25"
    >
      <m.span
        initial={{ scale: 0.6, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", duration: 0.6, bounce: 0.35, delay: 0.1 }}
        className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-exito/15 text-exito"
      >
        <PartyPopper aria-hidden className="size-5" />
      </m.span>
      <span className="min-w-0">
        <span className="titulo-display block text-2xl leading-none">¡Tu página ya está en línea!</span>
        <span className="mt-0.5 block text-sm text-grafito">Compártela donde estén tus futuros alumnos: tu bio, tus estados y tus grupos.</span>
      </span>
    </m.div>
  );
}
