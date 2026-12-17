"use client";

import { useRef, useState } from "react";
import { m, useInView, useReducedMotion } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { fechaSinAnio, numero } from "@/lib/formato";

/** Retrasos que se acortan (s), de la semana más vieja a la actual: la ola acelera hacia "esta semana". */
const retraso = (i: number) => 0.12 + 0.22 * Math.sqrt(i / 11);

/**
 * Sesiones completadas por semana; la actual en tinta con cinta de acento. Cada barra es enfocable y
 * el pie dice su semana. Crecen en ola una vez al llegar a la pantalla.
 */
export function BarrasSemanas({
  datos,
}: {
  datos: { lunes: string; valor: number }[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enVista = useInView(ref, { once: true, amount: 0.4 });
  const quieto = useReducedMotion();
  const listo = quieto || enVista;
  const [activa, setActiva] = useState<number | null>(null);
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  const actual = datos.length - 1;
  const total = datos.reduce((t, d) => t + d.valor, 0);
  const media = total / Math.max(1, datos.length);
  const sobre = (i: number | null) => (i === null ? null : datos[i]);
  const resaltada = sobre(activa);

  return (
    <figure className="m-0">
      <div
        ref={ref}
        className="relative flex h-32 items-end gap-1.5"
        onPointerLeave={() => setActiva(null)}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-linea-fuerte/70"
          style={{ bottom: `${(media / maximo) * 85}%` }}
        />
        {datos.map((d, i) => {
          const esActual = i === actual;
          const enfocada = activa === i;
          return (
            <button
              key={d.lunes}
              type="button"
              aria-label={`Semana del ${fechaSinAnio(d.lunes)}: ${d.valor} ${d.valor === 1 ? "sesión" : "sesiones"}${esActual ? " (esta semana)" : ""}`}
              onPointerEnter={() => setActiva(i)}
              onFocus={() => setActiva(i)}
              onBlur={() => setActiva(null)}
              className="relative flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end gap-1 rounded-[2px] outline-offset-2"
            >
              {d.valor > 0 && (
                <m.span
                  aria-hidden
                  className={`cifra text-[11px] ${esActual || enfocada ? "font-semibold text-tinta" : "text-tenue"}`}
                  initial={quieto ? false : { opacity: 0, y: 4 }}
                  animate={listo ? { opacity: 1, y: 0 } : undefined}
                  transition={{
                    duration: 0.2,
                    delay: retraso(i) + 0.18,
                    ease: CURVA_SALIDA,
                  }}
                >
                  {d.valor}
                </m.span>
              )}
              <m.span
                aria-hidden
                initial={quieto ? false : { scaleY: 0 }}
                animate={listo ? { scaleY: 1 } : undefined}
                transition={{
                  duration: 0.42,
                  delay: retraso(i),
                  ease: CURVA_SALIDA,
                }}
                className={`relative w-full max-w-7 rounded-t-[2px] transition-colors duration-150 ${
                  esActual
                    ? "bg-tinta"
                    : d.valor
                      ? enfocada
                        ? "bg-tinta/45"
                        : "bg-tinta/20"
                      : "bg-linea-fuerte/50"
                }`}
                style={{
                  height: d.valor ? `${(d.valor / maximo) * 85}%` : 2,
                  originY: 1,
                }}
              >
                {esActual && d.valor > 0 && (
                  <m.span
                    className="absolute inset-x-0 top-0 h-[3px] rounded-t-[2px] bg-acento"
                    style={{ originX: 0 }}
                    initial={quieto ? false : { scaleX: 0 }}
                    animate={listo ? { scaleX: 1 } : undefined}
                    transition={{
                      duration: 0.24,
                      delay: retraso(i) + 0.3,
                      ease: CURVA_SALIDA,
                    }}
                  />
                )}
              </m.span>
            </button>
          );
        })}
      </div>
      <div
        aria-hidden
        className="flex justify-between gap-2 border-t border-linea-fuerte/60 pt-1.5"
      >
        <span className="etiqueta">
          {resaltada
            ? `Sem. ${fechaSinAnio(resaltada.lunes)}`
            : fechaSinAnio(datos[0]?.lunes)}
        </span>
        <span className="etiqueta inline-flex items-center gap-1.5 text-grafito">
          {resaltada ? (
            <span className="cifra">
              {resaltada.valor} {resaltada.valor === 1 ? "sesión" : "sesiones"}
            </span>
          ) : (
            <>
              <span className="size-1.5 bg-acento" />
              Esta semana
            </>
          )}
        </span>
      </div>
      <p className="mt-2 text-xs text-tenue">
        Media <span className="cifra text-grafito">{numero(media)}</span> por
        semana (línea discontinua) ·{" "}
        <span className="cifra text-grafito">{total}</span> en {datos.length}{" "}
        semanas
      </p>
      <div className="sr-only">
        <table>
          <caption>Sesiones completadas por semana</caption>
          <tbody>
            {datos.map((d) => (
              <tr key={d.lunes}>
                <th scope="row">Semana del {fechaSinAnio(d.lunes)}</th>
                <td>{d.valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
