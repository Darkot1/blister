"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

/**
 * Motion con LazyMotion + `m.*`: solo se carga lo que la app usa. Con "user", el movimiento reducido
 * del dispositivo apaga desplazamientos y escalas.
 */
export function ProveedorMovimiento({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
