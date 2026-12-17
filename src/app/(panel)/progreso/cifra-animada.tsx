"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { numero } from "@/lib/formato";

/**
 * Un número que cuenta hasta su nuevo valor (250 ms, curva de salida) cuando cambia el dato
 * (otro punto bajo el cursor, otro ejercicio, otra métrica). Escribe en el nodo de texto, sin
 * re-render por cuadro. El primer valor sale tal cual del servidor; con movimiento reducido salta.
 * Ancho estable: la letra es mono tabular (`cifra`/`cifra-display`), así que no baila al contar.
 */
export function CifraAnimada({ valor, decimales = 1, className }: { valor: number | null; decimales?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const mv = useMotionValue(valor ?? 0);
  // React pinta solo el primer valor: los siguientes los escribe la animación (si React también
  // escribiera el final, se vería un cuadro con el número nuevo antes de empezar a contar).
  const [inicial] = useState(valor);
  const quieto = useReducedMotion();

  useMotionValueEvent(mv, "change", (v) => {
    if (ref.current) ref.current.textContent = numero(v, decimales);
  });

  useEffect(() => {
    if (valor === null) {
      if (ref.current) ref.current.textContent = "—";
      return;
    }
    if (quieto) {
      mv.jump(valor);
      if (ref.current) ref.current.textContent = numero(valor, decimales);
      return;
    }
    const control = animate(mv, valor, { duration: 0.25, ease: CURVA_SALIDA });
    return () => control.stop();
  }, [valor, decimales, quieto, mv]);

  return (
    <span ref={ref} className={className}>
      {numero(inicial, decimales)}
    </span>
  );
}
