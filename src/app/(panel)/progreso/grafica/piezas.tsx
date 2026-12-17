"use client";

import { useEffect, useState } from "react";
import { animate, m, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { CURVA_MOVIMIENTO, CURVA_SALIDA } from "@/components/ui/movimiento";
import { CAMBIO, DIBUJO } from "./tiempos";

/** Rectángulo del recorte que se abre de izquierda a derecha con el valor de entrada. */
export function Barrido({ entrada, x, ancho, alto }: { entrada: MotionValue<number>; x: number; ancho: number; alto: number }) {
  return <m.rect x={x} y={0} width={ancho} height={alto} style={{ scaleX: entrada, originX: 0, transformBox: "fill-box" }} />;
}

/**
 * Trazo de un conjunto de datos. Se dibuja al montarse (la primera vez a la par del barrido de
 * entrada; después, en {@link CAMBIO}) y se apaga al salir. Su área se descubre con el mismo avance.
 */
export function Trazo({
  ruta,
  area,
  listo,
  primero,
  quieto,
  idClip,
  x,
  ancho,
  alto,
}: {
  ruta: string;
  area: string;
  listo: boolean;
  primero: boolean;
  quieto: boolean;
  idClip: string;
  x: number;
  ancho: number;
  alto: number;
}) {
  const avance = useMotionValue(quieto ? 1 : 0);
  const [duracion] = useState(primero ? DIBUJO : CAMBIO);
  useEffect(() => {
    if (!listo) return;
    if (quieto) return avance.jump(1);
    const control = animate(avance, 1, { duration: duracion, ease: duracion === DIBUJO ? CURVA_SALIDA : CURVA_MOVIMIENTO });
    return () => control.stop();
  }, [listo, quieto, avance, duracion]);
  // pathLength en 0 deja un punto visible por el remate redondo: se oculta hasta que arranca.
  const opacidadTrazo = useTransform(avance, [0, 0.01], [0, 1]);

  return (
    <m.g aria-hidden exit={{ opacity: 0 }} transition={{ duration: 0.16, ease: CURVA_SALIDA }}>
      <defs>
        <clipPath id={idClip}>
          <Barrido entrada={avance} x={x} ancho={ancho} alto={alto} />
        </clipPath>
      </defs>
      {area && <path d={area} clipPath={`url(#${idClip})`} className="fill-tinta/[0.06]" />}
      <m.path
        d={ruta}
        fill="none"
        className="stroke-tinta"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ pathLength: avance, opacity: opacidadTrazo }}
      />
    </m.g>
  );
}

/**
 * Una marca de la serie. Su posición se anima por transform (se desliza al cambiar los datos). En la
 * entrada aparece cuando el barrido llega a su X; si nace después (la serie creció), aparece sola.
 */
export function Marca({
  x,
  y,
  tipo,
  fraccion,
  entrada,
  revelada,
  quieto,
}: {
  x: number;
  y: number;
  tipo: "punto" | "record" | "ultimo";
  fraccion: number;
  entrada: MotionValue<number>;
  revelada: boolean;
  quieto: boolean;
}) {
  // Del 0 al 0.9 del barrido, para que la última llegue antes de que termine.
  const f = Math.min(0.9, fraccion * 0.9);
  const sello = tipo !== "punto";
  const opacidad = useTransform(entrada, [f, f + 0.06], [0, 1]);
  // Sellos (récord, último) caen desde 1,35× como `.entra-sello`; los puntos crecen desde 0,6.
  const escala = useTransform(entrada, [f, f + 0.1], [sello ? 1.35 : 0.6, 1]);
  const [nace] = useState(() => revelada && !quieto);

  return (
    <m.g initial={nace ? { x, y, opacity: 0 } : { x, y }} animate={{ x, y, opacity: 1 }} transition={{ duration: CAMBIO, ease: CURVA_MOVIMIENTO, opacity: { duration: 0.2, delay: 0.25 } }}>
      <m.g style={{ opacity: opacidad, scale: escala, transformBox: "fill-box", originX: 0.5, originY: 0.5 }}>
        {tipo === "punto" && <circle cx={0} cy={0} r="3" className="fill-tinta" />}
        {tipo === "record" && <rect x={-4.5} y={-4.5} width={9} height={9} rx={1} className="fill-tinta stroke-superficie" strokeWidth="2" />}
        {tipo === "ultimo" && <circle cx={0} cy={0} r="5.5" className="fill-acento stroke-superficie" strokeWidth="2" />}
      </m.g>
    </m.g>
  );
}

/** Rótulo directo del mayor récord: uno solo, sobre su marca. Se desliza con ella. */
export function RotuloRecord({
  x,
  y,
  texto,
  fraccion,
  entrada,
  quieto,
}: {
  x: number;
  y: number;
  texto: string;
  fraccion: number;
  entrada: MotionValue<number>;
  quieto: boolean;
}) {
  const f = Math.min(0.9, fraccion * 0.9);
  const opacidad = useTransform(entrada, [Math.min(0.95, f + 0.05), Math.min(1, f + 0.12)], [0, 1]);
  return (
    <m.g initial={{ x, y }} animate={{ x, y }} transition={{ duration: quieto ? 0 : CAMBIO, ease: CURVA_MOVIMIENTO }}>
      <m.text x={0} y={-12} textAnchor="middle" className="etiqueta fill-grafito text-[10px]" style={{ opacity: opacidad }}>
        {texto}
      </m.text>
    </m.g>
  );
}
