/**
 * Línea de tendencia mínima (una serie, en orden cronológico). Trazo de 2 px en tinta, sin ejes:
 * acompaña a la cifra grande, no la reemplaza. Una regla discontinua marca el primer valor (de dónde
 * partió) y el último punto es una marca cuadrada naranja, como las marcas de la planilla.
 */
export function LineaTendencia({ valores, etiqueta, className = "" }: { valores: number[]; etiqueta: string; className?: string }) {
  if (valores.length < 2) return null;
  const ancho = 120;
  const alto = 36;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min || 1;
  const puntos = valores.map((v, i) => [
    (i / (valores.length - 1)) * (ancho - 6) + 3,
    alto - 4 - ((v - min) / rango) * (alto - 8),
  ]);
  const [ux, uy] = puntos.at(-1)!;
  const base = puntos[0][1];
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={etiqueta} className={`h-9 w-28 overflow-visible ${className}`}>
      <line x1="0" x2={ancho} y1={base} y2={base} stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      <polyline
        points={puntos.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        strokeLinejoin="miter"
        vectorEffect="non-scaling-stroke"
      />
      <rect x={ux - 3.5} y={uy - 3.5} width="7" height="7" rx="1" fill="var(--acento)" />
    </svg>
  );
}
