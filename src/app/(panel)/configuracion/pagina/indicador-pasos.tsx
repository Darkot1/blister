"use client";

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { PASOS, pasoCompleto, type Borrador, type Paso } from "./modelo";

/**
 * Los pasos, arriba: dónde estás, qué está completo y salto directo a cualquiera. En el celular se
 * desplazan de lado dentro de su propia franja (sin ensanchar la página).
 * `relative` en la lista: los textos `sr-only` (absolutos) quedan dentro de ella y no ensanchan la página.
 */
export function Pasos({ actual, b, irA }: { actual: Paso; b: Borrador; irA: (p: Paso) => void }) {
  const indice = PASOS.findIndex((p) => p.id === actual);
  const lista = useRef<HTMLOListElement>(null);
  // En el celular la fila se desplaza de lado: el paso actual siempre queda a la vista.
  useEffect(() => {
    const ol = lista.current;
    const boton = ol?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!ol || !boton || ol.scrollWidth <= ol.clientWidth) return;
    ol.scrollTo({ left: boton.offsetLeft - (ol.clientWidth - boton.offsetWidth) / 2, behavior: "smooth" });
  }, [actual]);
  return (
    <nav aria-label="Pasos de tu página" className="mb-5">
      <div aria-hidden className="mb-3 h-1 overflow-hidden rounded-[var(--radius-control)] bg-hueso">
        {/* La barra crece con transform (no con el ancho): no recalcula el diseño de la página en cada fotograma. */}
        <div
          className="h-full origin-left rounded-[var(--radius-control)] bg-acento transition-transform duration-500 ease-movimiento"
          style={{ transform: `scaleX(${(indice + 1) / PASOS.length})` }}
        />
      </div>
      <ol ref={lista} className="relative -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {PASOS.map((p, i) => {
          const completo = pasoCompleto(b, p.id);
          const esActual = p.id === actual;
          return (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                onClick={() => irA(p.id)}
                aria-current={esActual ? "step" : undefined}
                className={`relative inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] pr-3.5 pl-1.5 text-sm transition-[color,transform] duration-200 ease-salida active:scale-[0.97] ${
                  esActual ? "text-sobre-tinta" : "text-grafito hover:bg-hueso hover:text-tinta"
                }`}
              >
                {/* Una sola pastilla que viaja al paso elegido: se ve de dónde vienes y adónde vas. */}
                {esActual && (
                  <m.span
                    layoutId="paso-actual"
                    aria-hidden
                    className="absolute inset-0 rounded-[var(--radius-control)] bg-tinta"
                    transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                  />
                )}
                <span
                  aria-hidden
                  className={`relative grid size-6 place-items-center rounded-[var(--radius-control)] text-xs tabular-nums transition-colors duration-200 ${
                    esActual ? "bg-sobre-tinta/15" : completo ? "bg-exito/15 text-exito" : "bg-hueso"
                  }`}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <m.span
                      key={completo && !esActual ? "hecho" : "numero"}
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      transition={{ duration: 0.18, ease: CURVA_SALIDA }}
                      className="grid place-items-center"
                    >
                      {completo && !esActual ? <Check className="size-3.5" /> : i + 1}
                    </m.span>
                  </AnimatePresence>
                </span>
                <span className="relative">{p.corto}</span>
                {completo && <span className="sr-only"> (completo)</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
