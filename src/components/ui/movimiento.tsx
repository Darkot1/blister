"use client";

import { m, useReducedMotion, type Transition } from "motion/react";

/**
 * Las curvas de la app, iguales a las de globals.css (`--ease-salida`, `--ease-movimiento`, `--ease-cajon`).
 * Nunca `easeIn` en la interfaz: arranca lento justo cuando el usuario está mirando.
 */
export const CURVA_SALIDA = [0.23, 1, 0.32, 1] as const;
export const CURVA_MOVIMIENTO = [0.77, 0, 0.175, 1] as const;
export const CURVA_CAJON = [0.32, 0.72, 0, 1] as const;

/** Entrada corta: sube 6 px mientras aparece. Se esparce en cualquier `m.*` ({...APARECE}). */
export const APARECE = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: CURVA_SALIDA } satisfies Transition,
};

/** Latido de opacidad para "cargando" o "pendiente". */
export const PULSO = { opacity: [1, 0.5, 1] };
export const RITMO_PULSO: Transition = { duration: 2, repeat: Infinity, ease: "easeInOut" };

/**
 * Bucles infinitos (pulsos, LEDs, flujos): con movimiento reducido se quedan quietos.
 * MotionConfig solo frena desplazamientos y escalas, no la opacidad; por eso este hook.
 */
export const useBucle = () => !useReducedMotion();

/** Bloque que late mientras carga: base de los esqueletos. */
export function Pulso({ className = "" }: { className?: string }) {
  const bucle = useBucle();
  return <m.div aria-hidden className={className} animate={bucle ? PULSO : undefined} transition={RITMO_PULSO} />;
}

/** Onda que se expande y se desvanece (como un radar) sobre un círculo SVG: "en curso". */
export function Onda({ className = "", ...circulo }: { cx: number; cy: number; r: number; className?: string }) {
  const bucle = useBucle();
  return (
    <m.circle
      {...circulo}
      className={className}
      style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      animate={bucle ? { scale: [1, 2], opacity: [1, 0] } : undefined}
      transition={{ duration: 1, repeat: Infinity, ease: [0, 0, 0.2, 1] }}
    />
  );
}

/** Bloque que entra con {@link APARECE}; `retraso` (s) escalona bloques vecinos (bento, tarjetas). */
export function Aparece({
  retraso = 0,
  como = "div",
  className,
  children,
}: {
  retraso?: number;
  /** `li` para que una lista siga siendo válida (ul > li). */
  como?: "div" | "li";
  className?: string;
  children: React.ReactNode;
}) {
  const Elemento = como === "li" ? m.li : m.div;
  return (
    <Elemento initial={APARECE.initial} animate={APARECE.animate} transition={{ ...APARECE.transition, delay: retraso }} className={className}>
      {children}
    </Elemento>
  );
}

/**
 * Como {@link Aparece}, pero entra cuando llega a la pantalla (una sola vez): para bloques largos que
 * quedan por debajo del primer pantallazo (páginas públicas). Con movimiento reducido solo aparece.
 */
export function AlVerse({ retraso = 0, className, children }: { retraso?: number; className?: string; children: React.ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.7, ease: CURVA_SALIDA, delay: retraso }}
      className={className}
    >
      {children}
    </m.div>
  );
}
