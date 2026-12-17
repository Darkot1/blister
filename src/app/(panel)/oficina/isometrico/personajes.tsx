"use client";

import { m } from "motion/react";
import { APARECE, useBucle } from "@/components/ui/movimiento";
import { type Agente } from "@/lib/agentes/catalogo";
import {
  type VistaActor,
} from "../movimiento";
import { iso, puntos } from "./geometria";

/** Altura de la coronilla sobre los pies (sentado, el cuerpo baja). */
export const coronilla = (v: VistaActor) => {
  const { peinado, accesorio } = v.agente.apariencia;
  const extra = accesorio === "corona" ? 8 : peinado === "rizado" || peinado === "mono" ? 6 : 0;
  return iso(v.c, v.r).y + (v.sentado ? 10 : 0) - 68 - extra;
};

/** Agente con su camiseta, su piel, su peinado y su detalle: camina (piernas alternas), se sienta y mira hacia donde va. */
export function Personaje({ v, t, seleccionado, alTocar }: { v: VistaActor; t: number; seleccionado: boolean; alTocar: () => void }) {
  const { x, y } = iso(v.c, v.r);
  const { apariencia: ap, tinte, icono: Icono } = v.agente;
  const cara = v.mira === "frente" || v.mira === "c+" || v.mira === "r+";
  const ojo = v.mira === "c+" ? 2.5 : v.mira === "r+" ? -2.5 : 0;
  // Paso tranquilo cuando pasean, rápido cuando van a una junta.
  const zancada = v.caminando ? Math.floor(t / (v.velocidad > 2 ? 170 : 320)) % 2 : 0;
  const yb = y + (v.sentado ? 10 : v.caminando ? -zancada : 0);
  const hombro = ap.fornido ? 17 : 14;
  const hy = yb - 56;

  return (
    <g aria-hidden onClick={alTocar} className="cursor-pointer">
      {!v.sentado && <ellipse cx={x} cy={y} rx={12} ry={5} fill="#000" opacity={0.22} />}
      {seleccionado && !v.sentado && <ellipse cx={x} cy={y} rx={17} ry={7.5} fill="none" strokeWidth={2} className="stroke-acento" />}
      {!v.sentado && (
        <>
          <rect x={x - 8} y={yb - 22} width={6} height={22 - (zancada ? 4 : 0)} rx={2} fill="#3a3631" />
          <rect x={x + 2} y={yb - 22} width={6} height={22 - (zancada ? 0 : v.caminando ? 4 : 0)} rx={2} fill="#3a3631" />
        </>
      )}
      <path d={`M ${x - hombro} ${yb - 18} V ${yb - 42} a ${hombro} ${hombro * 0.8} 0 0 1 ${hombro * 2} 0 V ${yb - 18} z`} fill={tinte} />
      {cara && <Icono x={x - 7} y={yb - 38} width={14} height={14} color="#171512" strokeWidth={2} aria-hidden />}
      {cara && ap.accesorio === "silbato" && (
        <>
          <path d={`M ${x - 4} ${yb - 45} L ${x - 9} ${yb - 33}`} stroke="#171512" strokeWidth={0.8} />
          <rect x={x - 13} y={yb - 34} width={7} height={4} rx={1.5} fill="#c0c6ce" />
        </>
      )}
      <Peinado ap={ap} x={x} hy={hy} cara={cara} capa="detras" />
      <circle cx={x} cy={hy} r={11} fill={ap.piel} />
      {cara && (
        <>
          <circle cx={x - 4 + ojo} cy={hy - 1} r={1.4} fill="#171512" />
          <circle cx={x + 4 + ojo} cy={hy - 1} r={1.4} fill="#171512" />
          <path d={`M ${x - 3.5 + ojo} ${hy + 4} q 3.5 2.5 7 0`} stroke="#171512" strokeWidth={1.2} fill="none" strokeLinecap="round" />
          {ap.accesorio === "gafas" && (
            <g fill="none" stroke="#171512" strokeWidth={1.1}>
              <circle cx={x - 4 + ojo} cy={hy - 1} r={3.3} />
              <circle cx={x + 4 + ojo} cy={hy - 1} r={3.3} />
              <path d={`M ${x - 0.7 + ojo} ${hy - 1} h 1.4`} />
            </g>
          )}
        </>
      )}
      <Peinado ap={ap} x={x} hy={hy} cara={cara} capa="delante" />
      {ap.accesorio === "cinta" && <rect x={x - 11.5} y={hy - 7} width={23} height={3.5} rx={1} fill="#d9534f" />}
      {ap.accesorio === "audifonos" && (
        <g fill="#2a2723">
          <path d={`M ${x - 12} ${hy} a 12 12 0 0 1 24 0`} fill="none" stroke="#2a2723" strokeWidth={2.5} />
          <rect x={x - 14.5} y={hy - 3} width={4.5} height={8} rx={1.5} />
          <rect x={x + 10} y={hy - 3} width={4.5} height={8} rx={1.5} />
          {cara && <path d={`M ${x + 11} ${hy + 4} Q ${x + 9} ${hy + 8} ${x + 4 + ojo} ${hy + 7}`} fill="none" stroke="#2a2723" strokeWidth={1.2} />}
        </g>
      )}
      {ap.accesorio === "corona" && (
        <polygon
          points={puntos(
            { x: x - 7, y: hy - 10 },
            { x: x - 7.5, y: hy - 17 },
            { x: x - 3.5, y: hy - 13.5 },
            { x, y: hy - 19 },
            { x: x + 3.5, y: hy - 13.5 },
            { x: x + 7.5, y: hy - 17 },
            { x: x + 7, y: hy - 10 },
          )}
          fill="#e2b766"
          stroke="#b8893a"
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
      )}
      {seleccionado && v.sentado && <circle cx={x} cy={hy} r={14.5} fill="none" strokeWidth={2} className="stroke-acento" />}
    </g>
  );
}

const GORRA = "#2f6f6a";

/** El pelo en dos capas: lo que queda detrás de la cabeza y lo que va encima. */
function Peinado({ ap, x, hy, cara, capa }: { ap: Agente["apariencia"]; x: number; hy: number; cara: boolean; capa: "detras" | "delante" }) {
  const pelo = ap.pelo;
  const casquete = (color: string, alto = 6) => <path d={`M ${x - 11.5} ${hy - 1} a 11.5 11.5 0 0 1 23 0 q -11.5 ${-alto} -23 0 z`} fill={color} />;
  const nuca = <circle cx={x} cy={hy - 0.5} r={11.2} fill={pelo} />;

  if (capa === "detras") {
    if (ap.peinado === "largo") return <rect x={x - 12.5} y={hy - 2} width={25} height={cara ? 16 : 18} rx={5} fill={pelo} />;
    if (ap.peinado === "rizado")
      return (
        <g fill={pelo}>
          {[
            [-10, -3],
            [-7, -9],
            [0, -12],
            [7, -9],
            [10, -3],
            [-11, 4],
            [11, 4],
          ].map(([dx, dy]) => (
            <circle key={`${dx},${dy}`} cx={x + dx} cy={hy + dy} r={6.5} />
          ))}
        </g>
      );
    if (ap.peinado === "cola") return cara ? <circle cx={x + 12} cy={hy + 1} r={5} fill={pelo} /> : null;
    if (ap.peinado === "mono") return <circle cx={x} cy={hy - 12.5} r={5.5} fill={pelo} />;
    return null;
  }

  if (!cara) {
    if (ap.peinado === "gorra")
      return (
        <g>
          {nuca}
          {casquete(GORRA, 2)}
        </g>
      );
    if (ap.peinado === "cola")
      return (
        <g fill={pelo}>
          {nuca}
          <ellipse cx={x} cy={hy + 11} rx={4} ry={6} />
        </g>
      );
    return <g opacity={ap.peinado === "rapado" ? 0.85 : 1}>{nuca}</g>;
  }
  if (ap.peinado === "rapado") return <g opacity={0.9}>{casquete(pelo, 2.5)}</g>;
  if (ap.peinado === "gorra")
    return (
      <g>
        {casquete(GORRA, 3)}
        <ellipse cx={x} cy={hy - 2} rx={12.5} ry={2.8} fill="#24524e" />
      </g>
    );
  return casquete(pelo);
}

/** Globo sobre la cabeza: lo que dice, o puntos mientras trabaja. */
export function Globo({ v, texto }: { v: VistaActor; texto: string }) {
  const { x } = iso(v.c, v.r);
  const base = coronilla(v) - 8;
  const puntos3 = texto === "…";
  const ancho = puntos3 ? 30 : Math.min(180, texto.length * 6.1 + 18);
  return (
    <m.g {...APARECE} aria-hidden>
      <rect x={x - ancho / 2} y={base - 20} width={ancho} height={20} rx={5} className="fill-superficie stroke-linea-fuerte" strokeWidth={1} />
      <path d={`M ${x - 4} ${base - 1} l 4 6 l 4 -6`} className="fill-superficie" />
      {puntos3 ? (
        [-6, 0, 6].map((dx, i) => <Luz key={dx} cx={x + dx} cy={base - 10} className="fill-tinta" suave retraso={i * 0.16} />)
      ) : (
        <text x={x} y={base - 6} textAnchor="middle" fontSize={11} className="fill-tinta">
          {texto}
        </text>
      )}
    </m.g>
  );
}

/**
 * Luz de 1,8 px que late: a saltos como un LED, o `suave` como los puntos de "escribiendo".
 * `retraso` (s) desfasa luces vecinas para que no parpadeen al unísono.
 */
export function Luz({ cx, cy, className, suave = false, retraso = 0 }: { cx: number; cy: number; className: string; suave?: boolean; retraso?: number }) {
  const bucle = useBucle();
  return (
    <m.circle
      cx={cx}
      cy={cy}
      r={1.8}
      className={className}
      animate={bucle ? (suave ? { opacity: [1, 0.25, 1] } : { opacity: [1, 1, 0.25, 0.25] }) : undefined}
      transition={
        suave
          ? { duration: 1, repeat: Infinity, ease: "easeInOut", delay: retraso }
          : { duration: 1.8, repeat: Infinity, ease: "linear", times: [0, 0.5, 0.5, 1], delay: retraso }
      }
    />
  );
}
