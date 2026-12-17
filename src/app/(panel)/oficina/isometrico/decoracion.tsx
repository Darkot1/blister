"use client";

import { iso, puntos, subir } from "./geometria";

/** Ventanas en el muro del fondo, sobre la oficina abierta. */
export function Ventanas() {
  return (
    <g fill="var(--iso-piso)" aria-hidden>
      {[1.4, 4.1].map((c) => {
        const p = iso(c, 0);
        const q = iso(c + 1.6, 0);
        return <polygon key={c} points={puntos(subir(p, 76), subir(q, 76), subir(q, 28), subir(p, 28))} />;
      })}
    </g>
  );
}

/** Pantalla de la sala de juntas: una gráfica, o el caso y los encargos durante una junta. */
export function PantallaSala({ lineas }: { lineas: string[] }) {
  const p = iso(8.4, 0);
  const q = iso(10.8, 0);
  const libre = lineas.length <= 1;
  const punto = (k: number, alto: number) => subir(iso(8.6 + k * 2, 0), alto);
  const curva = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k, i) => punto(k, 40 + [0, 8, 4, 16, 14, 26][i]));
  const inicio = subir(iso(8.55, 0), 68);
  return (
    <g aria-hidden>
      <polygon points={puntos(subir(p, 80), subir(q, 80), subir(q, 30), subir(p, 30))} fill="var(--iso-pantalla)" />
      {libre ? (
        <polyline points={puntos(...curva)} fill="none" className="stroke-linea-fuerte" strokeWidth={2} strokeLinejoin="round" />
      ) : (
        // Texto inclinado con el muro (eje c).
        <g transform={`matrix(0.894 0.447 0 1 ${inicio.x} ${inicio.y})`}>
          {lineas.slice(-4).map((linea, i) => (
            <text key={i} y={i * 11} fontSize={8.5} fill={i === 0 && lineas.length <= 4 ? "#9ff0c7" : "#d6e2ee"}>
              {linea.length > 30 ? `${linea.slice(0, 29)}…` : linea}
            </text>
          ))}
        </g>
      )}
    </g>
  );
}

/** Pizarra en el muro izquierdo. */
export function Pizarra() {
  const p = iso(0, 1.2);
  const q = iso(0, 3.4);
  return (
    <g aria-hidden>
      <polygon points={puntos(subir(p, 76), subir(q, 76), subir(q, 32), subir(p, 32))} fill="var(--iso-tope)" />
      {[0, 1, 2].map((i) => {
        const a = iso(0, 1.5 + i * 0.25);
        const b = iso(0, 2.6 + i * 0.25 - (i === 2 ? 0.5 : 0));
        return <line key={i} x1={a.x} y1={a.y - 62 + i * 9} x2={b.x} y2={b.y - 62 + i * 9} className="stroke-linea-fuerte" strokeWidth={2} strokeLinecap="round" />;
      })}
    </g>
  );
}

/** Reloj de pared con la hora real, en el muro del fondo. */
export function Reloj({ minuto }: { minuto: number | null }) {
  const centro = subir(iso(6.7, 0), 62);
  const h = minuto === null ? null : { hora: ((minuto / 60) % 12) * 30, min: (minuto % 60) * 6 };
  // Redondeado: Node y el navegador difieren en el último decimal de sin/cos y eso rompe la hidratación.
  const redondo = (n: number) => Math.round(n * 100) / 100;
  const aguja = (grados: number, largo: number) => ({
    x: redondo(Math.sin((grados * Math.PI) / 180) * largo),
    y: redondo(-Math.cos((grados * Math.PI) / 180) * largo),
  });
  return (
    // Plano del muro: el eje x sigue la pared (c), el y queda vertical.
    <g transform={`matrix(0.894 0.447 0 1 ${centro.x} ${centro.y})`} aria-hidden>
      <circle r={15} fill="var(--iso-tope)" stroke="var(--iso-pantalla)" strokeWidth={2.5} />
      {Array.from({ length: 12 }, (_, i) => {
        const p = aguja(i * 30, 11.5);
        const q = aguja(i * 30, i % 3 === 0 ? 8.5 : 10);
        return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="var(--iso-pantalla)" strokeWidth={i % 3 === 0 ? 1.6 : 0.8} />;
      })}
      {h && (
        <>
          <line x2={aguja(h.hora, 6.5).x} y2={aguja(h.hora, 6.5).y} stroke="var(--iso-pantalla)" strokeWidth={2.2} strokeLinecap="round" />
          <line x2={aguja(h.min, 10).x} y2={aguja(h.min, 10).y} stroke="var(--iso-pantalla)" strokeWidth={1.4} strokeLinecap="round" />
        </>
      )}
      <circle r={1.6} className="fill-acento" />
    </g>
  );
}

type TipoPlanta = "monstera" | "lengua" | "arbusto";
export const PLANTAS: [number, number, TipoPlanta][] = [
  [6.5, 0.45, "monstera"],
  [0.45, 6.4, "lengua"],
  [5.75, 7.55, "arbusto"],
  [11.55, 0.5, "lengua"],
  [6.55, 4.45, "arbusto"],
  [3.4, 9.55, "monstera"],
];

/** Tres plantas distintas: monstera de hojas anchas, lengua de suegra alta y un arbusto redondo en maceta blanca. */
export function Planta({ c, r, tipo }: { c: number; r: number; tipo: TipoPlanta }) {
  const { x, y } = iso(c, r);
  const maceta =
    tipo === "arbusto" ? (
      <g>
        <path d={`M ${x - 10} ${y - 24} h 20 v 20 a 10 4 0 0 1 -20 0 z`} fill="var(--iso-tope)" />
        <ellipse cx={x} cy={y - 24} rx={10} ry={4} fill="var(--iso-izq)" />
      </g>
    ) : (
      <g>
        <path d={`M ${x - 11} ${y - 18} h 22 l -3 18 h -16 z`} fill="var(--iso-maceta)" />
        <rect x={x - 12.5} y={y - 21} width={25} height={4.5} rx={2} fill="var(--iso-maceta-clara)" />
      </g>
    );

  if (tipo === "lengua")
    return (
      <g aria-hidden>
        {maceta}
        {[
          [-7, 38, -3, "var(--iso-hoja-oscura)"],
          [6, 34, 4, "var(--iso-hoja-oscura)"],
          [-2.5, 48, -1, "var(--iso-hoja)"],
          [3, 42, 2, "var(--iso-hoja)"],
          [0, 30, 0, "var(--iso-hoja-clara)"],
        ].map(([dx, alto, inclina, color]) => {
          const base = x + (dx as number);
          const tope = y - 20 - (alto as number);
          return (
            <path
              key={`${dx}`}
              d={`M ${base - 3.5} ${y - 19} Q ${base - 3} ${tope + 14} ${base + (inclina as number)} ${tope} Q ${base + 3} ${tope + 14} ${base + 3.5} ${y - 19} z`}
              fill={color as string}
              stroke="var(--iso-hoja-clara)"
              strokeWidth={0.8}
              strokeOpacity={0.6}
            />
          );
        })}
      </g>
    );

  if (tipo === "arbusto")
    return (
      <g aria-hidden>
        {maceta}
        {[
          [-9, -32, 10, "var(--iso-hoja-oscura)"],
          [9, -32, 10, "var(--iso-hoja-oscura)"],
          [0, -38, 13, "var(--iso-hoja)"],
          [-5, -46, 9, "var(--iso-hoja)"],
          [6, -47, 8, "var(--iso-hoja-clara)"],
        ].map(([dx, dy, radio, color]) => (
          <circle key={`${dx},${dy}`} cx={x + (dx as number)} cy={y + (dy as number)} r={radio as number} fill={color as string} />
        ))}
        <circle cx={x + 3} cy={y - 50} r={2.5} fill="var(--iso-hoja-clara)" opacity={0.8} />
      </g>
    );

  // Monstera: tallos y hojas anchas en abanico.
  const hojas: [number, number, number, number, string][] = [
    [-14, -30, -30, 11, "var(--iso-hoja-oscura)"],
    [14, -31, 30, 11, "var(--iso-hoja-oscura)"],
    [-8, -43, -60, 10, "var(--iso-hoja)"],
    [9, -44, 58, 10, "var(--iso-hoja)"],
    [0, -50, 90, 9, "var(--iso-hoja-clara)"],
  ];
  return (
    <g aria-hidden>
      {hojas.map(([dx, dy]) => (
        <line key={`t${dx}`} x1={x} y1={y - 19} x2={x + dx * 0.7} y2={y + dy * 0.85} stroke="var(--iso-hoja-oscura)" strokeWidth={1.5} />
      ))}
      {maceta}
      {hojas.map(([dx, dy, giro, largo, color]) => (
        <g key={`h${dx}`} transform={`translate(${x + dx} ${y + dy}) rotate(${giro})`}>
          <ellipse rx={largo} ry={6.5} fill={color} />
          <path d={`M ${-largo + 2} 0 H ${largo - 2} M ${-3} 0 l -2 4 M 3 0 l 2 -4`} stroke="var(--iso-piso)" strokeWidth={0.9} opacity={0.6} />
        </g>
      ))}
    </g>
  );
}
