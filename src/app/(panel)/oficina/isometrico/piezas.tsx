"use client";

import { type Pantalla, iso, puntos, subir } from "./geometria";

/** Caja isométrica: tapa, cara izquierda (mira a +r) y cara derecha (mira a +c). */
export function Caja({
  c,
  r,
  dc,
  dr,
  h,
  z = 0,
  tope = "var(--iso-tope)",
  izq = "var(--iso-izq)",
  der = "var(--iso-der)",
}: {
  c: number;
  r: number;
  dc: number;
  dr: number;
  h: number;
  z?: number;
  tope?: string;
  izq?: string;
  der?: string;
}) {
  const [n, e, s, o] = [iso(c, r), iso(c + dc, r), iso(c + dc, r + dr), iso(c, r + dr)];
  const arriba = z + h;
  return (
    <g>
      <polygon points={puntos(subir(o, arriba), subir(s, arriba), subir(s, z), subir(o, z))} fill={izq} />
      <polygon points={puntos(subir(e, arriba), subir(s, arriba), subir(s, z), subir(e, z))} fill={der} />
      <polygon points={puntos(subir(n, arriba), subir(e, arriba), subir(s, arriba), subir(o, arriba))} fill={tope} />
    </g>
  );
}

export function Rejilla({ c, r, dc, dr, paso }: { c: number; r: number; dc: number; dr: number; paso: number }) {
  const lineas: [Pantalla, Pantalla][] = [];
  for (let i = paso; i < dc - 0.001; i += paso) lineas.push([iso(c + i, r), iso(c + i, r + dr)]);
  for (let i = paso; i < dr - 0.001; i += paso) lineas.push([iso(c, r + i), iso(c + dc, r + i)]);
  return (
    <g className="stroke-linea" strokeWidth={1}>
      {lineas.map(([p, q], i) => (
        <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
      ))}
    </g>
  );
}

export function Placa({
  en,
  texto,
  tenue = false,
  seleccionado = false,
  alTocar,
}: {
  en: Pantalla;
  texto: string;
  tenue?: boolean;
  seleccionado?: boolean;
  alTocar?: () => void;
}) {
  const ancho = texto.length * 6.4 + 20;
  const base = en.y + 23;
  return (
    // El foco lo llevan los escritorios; la placa solo amplía la zona clicable.
    <g aria-hidden onClick={alTocar} className={alTocar ? "cursor-pointer" : undefined}>
      {/* Rótulo de planilla: placa de 3 px (no píldora) y el nombre en mono, en mayúsculas. */}
      <rect x={en.x - ancho / 2} y={base} width={ancho} height={20} rx={3} className={seleccionado ? "fill-tinta" : "fill-hueso"} />
      <text
        x={en.x}
        y={base + 13.5}
        textAnchor="middle"
        fontSize={10}
        letterSpacing="0.04em"
        className={`font-mono uppercase ${seleccionado ? "fill-sobre-tinta" : tenue ? "fill-tenue" : "fill-tinta"}`}
      >
        {texto}
      </text>
    </g>
  );
}
