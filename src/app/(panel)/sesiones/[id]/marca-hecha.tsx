"use client";

import { useState } from "react";
import { m } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";

/**
 * Sello de "hecha": placa casi cuadrada. Sin marcar, el ✓ queda tenue como pista; al marcarla el ✓ cae en su
 * sitio desde un poco más grande (como el sello de la planilla), seco, sin rebote.
 */
export function MarcaHecha({
  hecha,
  quieto,
  fallida,
  onClick,
  ...props
}: { hecha: boolean; quieto: boolean; fallida: boolean } & React.ComponentProps<"button">) {
  // Solo se anima lo que el entrenador acaba de tocar, no lo que ya venía marcado al abrir la sesión.
  const [tocada, setTocada] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={hecha}
      onClick={(e) => {
        setTocada(true);
        onClick?.(e);
      }}
      className={`tactil grid size-11 place-items-center justify-self-end rounded-[var(--radius-control)] border transition-[background-color,border-color,color,transform] duration-150 ease-salida active:scale-[0.94] ${
        hecha ? "border-tinta bg-tinta text-sobre-tinta" : "border-linea-fuerte/70 text-tenue/70 hover:border-tinta hover:text-tinta"
      } ${fallida ? "ring-2 ring-peligro ring-offset-2 ring-offset-superficie" : ""}`}
      {...props}
    >
      <m.svg
        key={hecha ? "si" : "no"}
        aria-hidden
        viewBox="0 0 24 24"
        initial={hecha && tocada && !quieto ? { opacity: 0, scale: 1.4 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: CURVA_SALIDA }}
        className={`size-5 fill-none stroke-current [stroke-linecap:square] [stroke-width:2.75] ${hecha ? "" : "opacity-50"}`}
      >
        <path d="M20 6 9 17l-5-5" />
      </m.svg>
    </button>
  );
}
