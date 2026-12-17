"use client";

import { type Pantalla, iso, subir } from "./geometria";
import { Caja } from "./piezas";

const JAULA = { c: 9.9, r: 7.9, dc: 1.15, dr: 0.85, h: 92 };

/** La jaula se dibuja en dos mitades para que quien entrena quede entre los postes de atrás y los de adelante. */
export function Jaula({ parte }: { parte: "fondo" | "frente" }) {
  const j = JAULA;
  const esquinas = [iso(j.c, j.r), iso(j.c + j.dc, j.r), iso(j.c, j.r + j.dr), iso(j.c + j.dc, j.r + j.dr)];
  const arriba = esquinas.map((p) => subir(p, j.h));
  const poste = (p: Pantalla, i: number) => <rect key={i} x={p.x - 2.5} y={p.y - j.h} width={5} height={j.h} fill="var(--iso-metal)" />;
  const travesano = (p: Pantalla, q: Pantalla) => <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="var(--iso-metal)" strokeWidth={4} />;
  if (parte === "fondo")
    return (
      <g aria-hidden>
        {poste(esquinas[0], 0)}
        {poste(esquinas[1], 1)}
        {travesano(arriba[0], arriba[1])}
      </g>
    );
  const barraR = j.r + j.dr / 2;
  const barraA = subir(iso(j.c - 0.25, barraR), 58);
  const barraB = subir(iso(j.c + j.dc + 0.25, barraR), 58);
  return (
    <g aria-hidden>
      <line x1={barraA.x} y1={barraA.y} x2={barraB.x} y2={barraB.y} className="stroke-linea-fuerte" strokeWidth={3} strokeLinecap="round" />
      {[0.1, 0.18].map((k) => (
        <g key={k}>
          <ellipse cx={barraA.x + (barraB.x - barraA.x) * k} cy={barraA.y + (barraB.y - barraA.y) * k} rx={5} ry={15} fill="var(--iso-metal)" />
          <ellipse cx={barraA.x + (barraB.x - barraA.x) * (1 - k)} cy={barraA.y + (barraB.y - barraA.y) * (1 - k)} rx={5} ry={15} fill="var(--iso-metal)" />
        </g>
      ))}
      {poste(esquinas[2], 2)}
      {poste(esquinas[3], 3)}
      {travesano(arriba[0], arriba[2])}
      {travesano(arriba[1], arriba[3])}
      {travesano(arriba[2], arriba[3])}
    </g>
  );
}

export function Banco() {
  return (
    <g aria-hidden>
      <Caja c={9.6} r={6.5} dc={1.2} dr={0.4} h={10} tope="var(--iso-metal)" izq="var(--iso-metal)" der="var(--iso-metal)" />
      <Caja c={9.65} r={6.53} dc={1.1} dr={0.34} h={6} z={10} tope="var(--iso-tapete)" izq="var(--iso-pantalla)" der="var(--iso-pantalla)" />
    </g>
  );
}

export function Mancuernero() {
  return (
    <g aria-hidden>
      <Caja c={11.2} r={6.3} dc={0.5} dr={1.5} h={20} />
      {[6.5, 6.85, 7.2, 7.55].map((r) => {
        const p = subir(iso(11.45, r), 24);
        return (
          <g key={r}>
            <circle cx={p.x - 6} cy={p.y} r={4.5} fill="var(--iso-metal)" />
            <circle cx={p.x + 6} cy={p.y} r={4.5} fill="var(--iso-metal)" />
            <line x1={p.x - 6} y1={p.y} x2={p.x + 6} y2={p.y} stroke="var(--iso-metal)" strokeWidth={2} />
          </g>
        );
      })}
    </g>
  );
}

export function PesasRusas() {
  return (
    <g aria-hidden>
      {[
        { c: 8.9, r: 9.4 },
        { c: 9.3, r: 9.6 },
      ].map(({ c, r }) => {
        const { x, y } = iso(c, r);
        return (
          <g key={c}>
            <path d={`M ${x - 5} ${y - 12} a 5 5 0 0 1 10 0`} fill="none" stroke="var(--iso-metal)" strokeWidth={2.5} />
            <circle cx={x} cy={y - 6} r={7} fill="var(--iso-metal)" />
          </g>
        );
      })}
    </g>
  );
}
