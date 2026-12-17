"use client";

import { m } from "motion/react";
import { APARECE, useBucle } from "@/components/ui/movimiento";
import { Plus } from "lucide-react";
import {
  BASE_DATOS,
  MESA_JUNTAS,
  type Punto,
} from "../movimiento";
import { type EstadoMonitor, type Pantalla, iso, puntos, rombo, subir } from "./geometria";
import { Luz } from "./personajes";
import { Caja } from "./piezas";

export function Silla({ punto }: { punto: Punto }) {
  const { x, y } = iso(punto.c, punto.r);
  return <rect x={x - 17} y={y - 50} width={34} height={44} rx={9} fill="var(--iso-silla)" aria-hidden />;
}

/** Respaldo de una silla vista desde atrás: tapa el cuerpo de quien se sienta, deja ver hombros y cabeza. */
export function Respaldo({ punto }: { punto: Punto }) {
  const { x, y } = iso(punto.c, punto.r);
  return <rect x={x - 16} y={y - 36} width={32} height={34} rx={9} fill="var(--iso-silla)" aria-hidden />;
}

export function Escritorio({
  centro,
  silla,
  ancho = 0.72,
  etiqueta,
  ocupado,
  monitor,
  deshabilitado,
  alAbrir,
  dosPantallas = false,
}: {
  centro: Punto;
  silla: Punto;
  ancho?: number;
  etiqueta: string;
  ocupado: boolean;
  monitor: EstadoMonitor;
  deshabilitado: boolean;
  alAbrir: () => void;
  dosPantallas?: boolean;
}) {
  const { x, y } = iso(centro.c, centro.r);
  const asiento = iso(silla.c, silla.r);
  const h = 20;
  const luz = (cx: number) =>
    monitor === "apagado" ? null : (
      monitor === "trabajando" ? (
        <Luz cx={cx} cy={y - h - 22} className="fill-acento" />
      ) : (
        <circle cx={cx} cy={y - h - 22} r={1.8} className={monitor === "listo" ? "fill-tinta" : "fill-linea-fuerte"} />
      )
    );

  return (
    <g
      role="button"
      tabIndex={deshabilitado ? -1 : 0}
      aria-label={etiqueta}
      aria-disabled={deshabilitado || undefined}
      onClick={deshabilitado ? undefined : alAbrir}
      onKeyDown={(e) => {
        if (!deshabilitado && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          alAbrir();
        }
      }}
      className={`group outline-none ${deshabilitado ? "" : "cursor-pointer"}`}
    >
      {/* Baldosa: filo al pasar, cobalto con el foco */}
      <polygon
        points={rombo(centro.c - 0.5, centro.r - 0.5, 1, 1)}
        fill="transparent"
        strokeWidth={2}
        strokeDasharray={ocupado ? undefined : "5 4"}
        className={`transition-colors ${deshabilitado ? "stroke-transparent" : "stroke-transparent group-hover:stroke-linea-fuerte group-focus-visible:stroke-acento"}`}
      />

      {!ocupado && !deshabilitado && (
        <g className="opacity-70 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <circle cx={asiento.x} cy={asiento.y - 66} r={13} className="fill-hueso stroke-linea-fuerte" strokeWidth={1} />
          <Plus x={asiento.x - 8} y={asiento.y - 74} width={16} height={16} className="text-tinta" aria-hidden />
        </g>
      )}

      <Caja c={centro.c - ancho / 2} r={centro.r - 0.36} dc={ancho} dr={0.72} h={h} />

      {/* Monitores (los vemos por detrás, con su luz) y taza */}
      <rect x={x + 10} y={y - h - 26} width={24} height={17} rx={2} fill="var(--iso-pantalla)" />
      <rect x={x + 19} y={y - h - 10} width={6} height={5} fill="var(--iso-pantalla)" />
      {luz(x + 30)}
      {dosPantallas && (
        <>
          <rect x={x + 36} y={y - h - 14} width={20} height={14} rx={2} fill="var(--iso-pantalla)" />
        </>
      )}
      <rect x={x - 26} y={y - h - 7} width={7} height={8} rx={1.5} fill="var(--iso-izq)" />
    </g>
  );
}

export function MesaJuntas({ conPapeles }: { conPapeles: boolean }) {
  const mesa = MESA_JUNTAS;
  return (
    <g aria-hidden>
      <Caja c={mesa.c} r={mesa.r} dc={mesa.dc} dr={mesa.dr} h={22} tope="var(--iso-mesa)" />
      {conPapeles &&
        [8.5, 9.5, 10.5].map((c) => {
          const p = subir(iso(c, 2.6), 22);
          return (
            <m.polygon
              key={c}
              {...APARECE}
              points={puntos(p, { x: p.x + 9, y: p.y + 4.5 }, { x: p.x, y: p.y + 9 }, { x: p.x - 9, y: p.y + 4.5 })}
              fill="var(--iso-tope)"
              style={{ opacity: 0.9 }}
            />
          );
        })}
    </g>
  );
}

export function Vidrio({ desde, hasta }: { desde: Pantalla; hasta: Pantalla }) {
  const alto = 62;
  return (
    <g aria-hidden>
      <polygon points={puntos(desde, hasta, subir(hasta, alto), subir(desde, alto))} className="fill-tinta" opacity={0.045} />
      <line x1={desde.x} y1={desde.y - alto} x2={hasta.x} y2={hasta.y - alto} className="stroke-linea-fuerte" strokeWidth={1.5} opacity={0.6} />
      <line x1={desde.x} y1={desde.y} x2={desde.x} y2={desde.y - alto} className="stroke-linea-fuerte" strokeWidth={1.5} opacity={0.6} />
      <line x1={hasta.x} y1={hasta.y} x2={hasta.x} y2={hasta.y - alto} className="stroke-linea-fuerte" strokeWidth={1.5} opacity={0.6} />
    </g>
  );
}

/** Rack de servidores contra el muro izquierdo; sus luces se vuelven cobalto mientras el equipo consulta. */
export function Rack({ r, activo, desfase }: { r: number; activo: boolean; desfase: number }) {
  const c = 0.12;
  const dc = 0.7;
  const dr = 0.8;
  const cara = c + dc;
  return (
    <g aria-hidden>
      <Caja c={c} r={r} dc={dc} dr={dr} h={96} tope="var(--iso-izq)" izq="var(--iso-der)" der="var(--iso-pantalla)" />
      {[16, 30, 44, 58, 72].map((nivel, i) => {
        const p = subir(iso(cara, r + 0.08), nivel);
        const q = subir(iso(cara, r + dr - 0.08), nivel);
        const luz = subir(iso(cara, r + 0.18), nivel + 5);
        const luz2 = subir(iso(cara, r + 0.3), nivel + 5);
        return (
          <g key={nivel}>
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="stroke-linea" strokeWidth={1.5} />
            <Luz cx={luz.x} cy={luz.y} className={activo ? "fill-acento" : "fill-linea-fuerte"} retraso={(i * 3 + desfase * 5) * 0.13} />
            <circle cx={luz2.x} cy={luz2.y} r={1.8} className="fill-linea-fuerte" opacity={0.5} />
          </g>
        );
      })}
    </g>
  );
}

export function BaseDeDatos({ activo }: { activo: boolean }) {
  const { x, y } = iso(BASE_DATOS.c, BASE_DATOS.r);
  const rx = 24;
  const ry = 12;
  return (
    <g aria-hidden>
      {[0, 18, 36].map((z) => {
        const base = y - 8 - z;
        return (
          <g key={z}>
            <path d={`M ${x - rx} ${base - 14} V ${base} A ${rx} ${ry} 0 0 0 ${x + rx} ${base} V ${base - 14} z`} fill="var(--iso-izq)" />
            <ellipse cx={x} cy={base - 14} rx={rx} ry={ry} fill="var(--iso-tope)" />
            <Luz cx={x + 12} cy={base - 2} className={activo ? "fill-acento" : "fill-linea-fuerte"} retraso={z * 0.02} />
          </g>
        );
      })}
    </g>
  );
}

/** Consulta en curso: de la base de datos a quien la hace, sentado en la sala de juntas. */
export function FlujoDatos({ hacia }: { hacia: Pantalla }) {
  const bucle = useBucle();
  const desde = subir(iso(BASE_DATOS.c, BASE_DATOS.r), 66);
  const control = { x: (desde.x + hacia.x) / 2, y: Math.min(desde.y, hacia.y) - 120 };
  return (
    <m.path
      d={`M ${desde.x} ${desde.y} Q ${control.x} ${control.y} ${hacia.x} ${hacia.y}`}
      fill="none"
      strokeWidth={2}
      strokeDasharray="6 8"
      strokeLinecap="round"
      className="stroke-acento"
      // El trazo discontinuo corre de la base de datos hacia quien consulta.
      animate={bucle ? { strokeDashoffset: [0, -28] } : undefined}
      transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
      aria-hidden
    />
  );
}
