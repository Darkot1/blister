"use client";

import { useRef } from "react";
import { m, useInView, useReducedMotion } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import type { VolumenGrupo } from "@/lib/entrenamiento/progreso";
import { numero } from "@/lib/formato";

/** Retrasos que se acortan (s): la ola arranca firme y se cierra rápido; del 8.º en adelante, juntos. */
const ESCALON = [0, 0.04, 0.075, 0.105, 0.13, 0.15, 0.165, 0.175];
const retraso = (i: number) => ESCALON[Math.min(i, ESCALON.length - 1)];

/**
 * Series semanales por grupo muscular (promedio de las últimas 4 semanas), barras horizontales en
 * tinta ordenadas de mayor a menor. Una muesca vertical marca el promedio de las 4 semanas
 * anteriores (comparar periodos sin una segunda serie de color) y una franja rayada el rango
 * habitual de 10–20 series para hipertrofia. Valor directo al final de cada barra; tabla para
 * lectores de pantalla.
 * Movimiento: al llegar a la pantalla, una vez, las barras crecen desde la base (scaleX) en ola con
 * retrasos decrecientes y la muesca del periodo anterior aparece cuando su barra ya llegó.
 */
export function VolumenGrupos({ grupos }: { grupos: VolumenGrupo[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const enVista = useInView(ref, { once: true, amount: 0.3 });
  const quieto = useReducedMotion();
  const listo = quieto || enVista;
  const tope =
    Math.max(22, ...grupos.flatMap((g) => [g.actual, g.anterior])) * 1.04;
  const pct = (v: number) => `${(v / tope) * 100}%`;

  return (
    <figure className="m-0">
      <div
        ref={ref}
        aria-hidden
        className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3rem] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem]"
      >
        {grupos.map((g, i) => {
          const sube = g.actual - g.anterior;
          return (
            <div
              key={g.grupo}
              className="contents"
              title={`${g.grupo}: ${numero(g.actual)} series por semana (antes ${numero(g.anterior)})`}
            >
              <span className="truncate text-sm">{g.grupo}</span>
              <span className="relative h-5">
                {/* Rango habitual 10–20 series. */}
                <span
                  className="trama absolute inset-y-0 opacity-70"
                  style={{
                    left: pct(10),
                    width: `calc(${pct(20)} - ${pct(10)})`,
                  }}
                />
                <m.span
                  className={`absolute inset-y-0.5 left-0 rounded-r-[2px] bg-tinta/80`}
                  style={{ width: pct(g.actual), originX: 0 }}
                  initial={quieto ? false : { scaleX: 0 }}
                  animate={listo ? { scaleX: 1 } : undefined}
                  transition={{
                    duration: 0.5,
                    delay: retraso(i),
                    ease: CURVA_SALIDA,
                  }}
                />
                {g.anterior > 0 && (
                  <m.span
                    className="absolute -inset-y-1 -ml-px w-[3px] rounded-[1px] bg-grafito ring-2 ring-superficie"
                    style={{ left: pct(g.anterior) }}
                    initial={quieto ? false : { opacity: 0, scaleY: 0.4 }}
                    animate={listo ? { opacity: 1, scaleY: 1 } : undefined}
                    transition={{
                      duration: 0.2,
                      delay: retraso(i) + 0.32,
                      ease: CURVA_SALIDA,
                    }}
                  />
                )}
              </span>
              <m.span
                className="cifra text-right text-sm"
                initial={quieto ? false : { opacity: 0 }}
                animate={listo ? { opacity: 1 } : undefined}
                transition={{ duration: 0.2, delay: retraso(i) + 0.2 }}
              >
                {numero(g.actual)}
                {Math.abs(sube) >= 0.5 && (
                  <span className="block text-[11px] text-tenue">{`${sube > 0 ? "+" : "−"}${numero(Math.abs(sube))}`}</span>
                )}
              </m.span>
            </div>
          );
        })}
      </div>
      <div
        aria-hidden
        className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-linea pt-2"
      >
        <span className="etiqueta inline-flex items-center gap-1.5">
          <span className="h-2 w-3 rounded-[1px] bg-tinta/80" /> Últimas 4
          semanas
        </span>
        <span className="etiqueta inline-flex items-center gap-1.5">
          <span className="h-3 w-[3px] rounded-[1px] bg-grafito" /> 4 anteriores
        </span>
        <span className="etiqueta inline-flex items-center gap-1.5">
          <span className="trama h-2 w-3 ring-1 ring-linea" /> 10–20 series
        </span>
      </div>
      {/* Envuelta: una tabla ignora el ancho de 1 px de sr-only y ensancharía la página. */}
      <div className="sr-only">
        <table>
          <caption>
            Series por semana y grupo muscular: promedio de las últimas 4
            semanas y de las 4 anteriores
          </caption>
          <thead>
            <tr>
              <th scope="col">Grupo</th>
              <th scope="col">Últimas 4 semanas</th>
              <th scope="col">4 anteriores</th>
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <tr key={g.grupo}>
                <th scope="row">{g.grupo}</th>
                <td>{numero(g.actual)}</td>
                <td>{numero(g.anterior)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
