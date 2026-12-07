"use client";

import { useState } from "react";
import { ETIQUETA_NIVEL, type NivelCondicion } from "@/lib/condiciones";
import { ALTO_FIGURA, ANCHO_FIGURA, CABEZA, DETALLES, PUNTOS_ARTICULARES, SILUETA, SLUGS_DIBUJADOS, TRAZOS, type Vista } from "./trazos";

export type RolMuscular = "principal" | "secundario" | "estabilizador";
export type MusculoMapa = { slug: string; nombre: string };

// La figura ocupa x ∈ [42, 158] de su lienzo de 200: se recorta el aire lateral.
const RECORTE_X = 40;
const ANCHO_UTIL = 120;
const SEPARACION = 10;
const ALTO_ETIQUETA = 18;
const VISTAS: { vista: Vista; titulo: string }[] = [
  { vista: "frontal", titulo: "Frente" },
  { vista: "posterior", titulo: "Espalda" },
];

const RELLENO_ROL: Record<RolMuscular, string> = {
  principal: "fill-tinta",
  secundario: "fill-tinta/55",
  estabilizador: "fill-tinta/30",
};

/** Modo condiciones: estado (aviso/peligro), nunca la tinta de la selección ni el acento. */
const RELLENO_NIVEL: Record<NivelCondicion, string> = {
  aviso: "fill-aviso/70",
  peligro: "fill-peligro/75",
};
const PUNTO_NIVEL: Record<NivelCondicion, string> = {
  aviso: "fill-aviso",
  peligro: "fill-peligro",
};
const TRAZO_NIVEL: Record<NivelCondicion, string> = {
  aviso: "stroke-aviso",
  peligro: "stroke-peligro",
};

/** Zonas con una condición activa del alumno: músculos de la región y articulaciones (por slug). */
export type CondicionesMapa = {
  musculos: Record<string, NivelCondicion>;
  articulaciones: Record<string, { nivel: NivelCondicion; nombre: string }>;
};

export const ETIQUETA_ROL: Record<RolMuscular, string> = {
  principal: "Principal",
  secundario: "Secundario",
  estabilizador: "Estabilizador",
};

/**
 * Cuerpo humano en SVG, frente y espalda lado a lado.
 *
 * - Selección: pasa `seleccionados` + `alAlternar` (cada clic alterna un slug).
 * - Solo lectura: pasa `resaltados` (slug → rol) para mostrar qué trabaja un ejercicio.
 * - Condiciones: pasa `condiciones` para pintar las zonas lesionadas del alumno en aviso/peligro.
 *
 * Cada trazo lleva `data-musculo` con el slug de public.musculos.
 */
export function MapaCorporal({
  musculos,
  seleccionados = [],
  resaltados,
  alAlternar,
  condiciones,
  mostrarProfundos = true,
  className = "",
}: {
  musculos: MusculoMapa[];
  seleccionados?: string[];
  resaltados?: Record<string, RolMuscular>;
  alAlternar?: (slug: string) => void;
  /** Modo condiciones (solo lectura). */
  condiciones?: CondicionesMapa;
  /** Con `false`, la lista de músculos sin trazo la pinta quien usa el mapa (p. ej. la barra de filtros). */
  mostrarProfundos?: boolean;
  className?: string;
}) {
  const [enfocado, setEnfocado] = useState<string | null>(null);
  const nombre = new Map(musculos.map((m) => [m.slug, m.nombre]));
  const elegidos = new Set(seleccionados);
  const interactivo = Boolean(alAlternar);
  const profundos = musculos.filter((m) => !SLUGS_DIBUJADOS.has(m.slug));

  const relleno = (slug: string) => {
    if (elegidos.has(slug)) return "fill-tinta";
    if (resaltados?.[slug]) return RELLENO_ROL[resaltados[slug]];
    if (condiciones?.musculos[slug]) return RELLENO_NIVEL[condiciones.musculos[slug]];
    if (enfocado === slug) return "fill-tinta/40";
    return "fill-tinta/[0.13]";
  };

  const mitad = (vista: Vista, reflejada: boolean) => (
    <>
      <path d={SILUETA} className="fill-tinta/[0.06]" />
      {!reflejada && <ellipse {...CABEZA} className="fill-tinta/[0.06]" />}
      {Object.entries(TRAZOS[vista]).map(([slug, d]) => {
        if (!nombre.has(slug)) return null;
        const etiqueta = nombre.get(slug)!;
        const accesible = interactivo && !reflejada;
        return (
          <path
            key={slug}
            d={d}
            data-musculo={slug}
            className={`${relleno(slug)} stroke-superficie transition-colors duration-150 [stroke-linejoin:round] [stroke-width:1.2] ${
              interactivo ? "cursor-pointer outline-none focus-visible:stroke-acento focus-visible:[stroke-width:2]" : ""
            }`}
            onPointerEnter={() => setEnfocado(slug)}
            onPointerLeave={() => setEnfocado(null)}
            onClick={alAlternar ? () => alAlternar(slug) : undefined}
            {...(accesible
              ? {
                  role: "checkbox",
                  tabIndex: 0,
                  "aria-checked": elegidos.has(slug),
                  "aria-label": etiqueta,
                  onFocus: () => setEnfocado(slug),
                  onBlur: () => setEnfocado(null),
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      alAlternar!(slug);
                    }
                  },
                }
              : { "aria-hidden": true })}
          >
            {!interactivo && !reflejada && <title>{etiqueta}</title>}
          </path>
        );
      })}
      {DETALLES[vista] && (
        <path d={DETALLES[vista]} className="pointer-events-none fill-none stroke-superficie [stroke-width:1.2]" />
      )}
      {condiciones &&
        Object.entries(PUNTOS_ARTICULARES[vista]).map(([slug, p]) => {
          const marca = condiciones.articulaciones[slug];
          if (!marca || (reflejada && p.central)) return null;
          return (
            <g key={slug} data-articulacion={slug} aria-hidden={reflejada || undefined}>
              <circle cx={p.cx} cy={p.cy} r={8.5} className={`fill-none ${TRAZO_NIVEL[marca.nivel]} [stroke-width:1.5]`} />
              <circle cx={p.cx} cy={p.cy} r={5} className={`${PUNTO_NIVEL[marca.nivel]} stroke-superficie [stroke-width:1.2]`}>
                {!reflejada && <title>{marca.nombre}</title>}
              </circle>
            </g>
          );
        })}
    </>
  );

  const anchoTotal = ANCHO_UTIL * 2 + SEPARACION;
  const resumen = resaltados
    ? Object.entries(resaltados)
        .map(([slug, rol]) => `${nombre.get(slug) ?? slug} (${ETIQUETA_ROL[rol].toLowerCase()})`)
        .join(", ")
    : "";
  const resumenCondiciones = condiciones
    ? [
        ...Object.values(condiciones.articulaciones).map((a) => `${a.nombre} (${ETIQUETA_NIVEL[a.nivel].toLowerCase()})`),
        ...Object.entries(condiciones.musculos).map(([slug, n]) => `${nombre.get(slug) ?? slug} (${ETIQUETA_NIVEL[n].toLowerCase()})`),
      ].join(", ")
    : "";
  const etiquetaMapa = condiciones
    ? resumenCondiciones ? `Zonas con una condición activa: ${resumenCondiciones}` : "Mapa corporal sin zonas con condiciones activas"
    : resumen ? `Músculos trabajados: ${resumen}` : "Mapa corporal";

  return (
    <div className={className}>
      <p aria-live="polite" className="mb-2 h-6 truncate text-center text-sm font-medium">
        {enfocado ? nombre.get(enfocado) : <span className="etiqueta">{interactivo ? "Toca un músculo para elegirlo" : ""}</span>}
      </p>

      <svg
        viewBox={`0 0 ${anchoTotal} ${ALTO_FIGURA + ALTO_ETIQUETA}`}
        className="mx-auto block max-h-[22rem] w-full select-none sm:max-h-[26rem]"
        {...(interactivo
          ? { role: "group", "aria-label": "Mapa corporal: elige músculos" }
          : { role: "img", "aria-label": etiquetaMapa })}
      >
        {VISTAS.map(({ vista, titulo }, i) => (
          <g key={vista} transform={`translate(${i * (ANCHO_UTIL + SEPARACION) - RECORTE_X} 0)`}>
            {mitad(vista, false)}
            <g transform={`translate(${ANCHO_FIGURA} 0) scale(-1 1)`}>{mitad(vista, true)}</g>
            <text x={ANCHO_FIGURA / 2} y={ALTO_FIGURA + 12} textAnchor="middle" aria-hidden
              className="fill-tenue font-mono text-[8px] font-medium tracking-[0.08em] uppercase">
              {titulo}
            </text>
          </g>
        ))}
      </svg>

      {resaltados && (
        <ul aria-label="Leyenda" className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-tenue">
          {(Object.keys(RELLENO_ROL) as RolMuscular[]).map((rol) => (
            <li key={rol} className="flex items-center gap-1.5">
              <svg aria-hidden viewBox="0 0 10 10" className="size-2.5"><rect width="10" height="10" rx="1" className={RELLENO_ROL[rol]} /></svg>
              {ETIQUETA_ROL[rol]}
            </li>
          ))}
        </ul>
      )}

      {condiciones && (
        <ul aria-label="Leyenda" className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-tenue">
          {(Object.keys(RELLENO_NIVEL) as NivelCondicion[]).map((n) => (
            <li key={n} className="flex items-center gap-1.5">
              <svg aria-hidden viewBox="0 0 10 10" className="size-2.5"><rect width="10" height="10" rx="1" className={RELLENO_NIVEL[n]} /></svg>
              {ETIQUETA_NIVEL[n]}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <svg aria-hidden viewBox="0 0 10 10" className="size-2.5"><circle cx="5" cy="5" r="3.5" className="fill-none stroke-tenue [stroke-width:1.5]" /></svg>
            Articulación
          </li>
        </ul>
      )}

      {interactivo && mostrarProfundos && profundos.length > 0 && (
        <div className="mt-4">
          <p className="etiqueta mb-2">Músculos profundos</p>
          <div className="flex flex-wrap gap-1.5">
            {profundos.map((m) => (
              <button
                key={m.slug}
                type="button"
                aria-pressed={elegidos.has(m.slug)}
                onClick={() => alAlternar!(m.slug)}
                className={`tactil h-7 rounded-[var(--radius-chip)] border px-2.5 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
                  elegidos.has(m.slug)
                    ? "border-tinta bg-tinta text-sobre-tinta"
                    : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
                }`}
              >
                {m.nombre}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
