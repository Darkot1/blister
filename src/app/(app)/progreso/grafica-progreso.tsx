"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  m,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { CURVA_MOVIMIENTO, CURVA_SALIDA } from "@/components/ui/movimiento";
import { fechaCorta, fechaSinAnio, numero } from "@/lib/formato";
import { CifraAnimada } from "./cifra-animada";

export type PuntoProgreso = {
  fecha: string;
  valor: number;
  nota?: string;
  /** Supera a todos los anteriores (récord personal). */
  record?: boolean;
};

/** Tiempos de la coreografía (s). Una sola fuente para que trazo, área, marcas y meta vayan juntos. */
const DIBUJO = 0.8; // primer trazo, de izquierda a derecha
const CAMBIO = 0.45; // otro conjunto de datos: las marcas se deslizan y el trazo se vuelve a dibujar

/**
 * Serie en el tiempo para /progreso (peso, 1RM estimado, carga, volumen…). Una sola serie en tinta
 * sobre una escala de fechas real; récords personales como marcas cuadradas, el mayor con su rótulo;
 * la última sesión en el acento. Una `referencia` opcional (la meta) va como regla discontinua.
 *
 * Movimiento, con intención:
 * - **Entrada** (al llegar a la pantalla, una vez): el trazo se dibuja de izquierda a derecha y cada
 *   marca aparece cuando el trazo la alcanza (un solo valor `entrada` gobierna trazo, área y marcas);
 *   la meta se descubre con el mismo barrido; el récord y el último punto se asientan al final.
 * - **Cambio de datos** (`clave`: otro ejercicio, métrica o rango): no se remonta. Las marcas y las
 *   reglas del eje se deslizan a su nueva posición (transform), el trazo viejo se apaga y el nuevo se
 *   dibuja a la vez; interrumpible: un cambio a mitad retoma desde donde está cada marca.
 * - **Cursor**: la regla vertical y el punto resaltado siguen al dedo con un resorte corto y saltan
 *   al punto más cercano; el valor del rótulo cuenta hasta el nuevo.
 * Solo transform, opacity, stroke-dashoffset (pathLength) y clip. Con movimiento reducido, todo en
 * su estado final y el cursor salta sin resorte. Teclado: flechas, Inicio/Fin; lector: región viva y
 * tabla de "Ver datos".
 */
export function GraficaProgreso({
  puntos,
  clave,
  unidad,
  titulo,
  decimales = 1,
  alto = 240,
  referencia,
}: {
  puntos: PuntoProgreso[];
  /** Identifica el conjunto de datos: al cambiar, la gráfica transiciona en vez de remontarse. */
  clave: string;
  unidad: string;
  /** Nombre accesible: "1RM estimado en Sentadilla". */
  titulo: string;
  decimales?: number;
  alto?: number;
  referencia?: { valor: number; etiqueta: string };
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(640);
  const [activo, setActivo] = useState<number | null>(null);
  const idTabla = useId();
  const idClip = useId().replace(/:/g, "");
  const quieto = useReducedMotion() ?? false;
  const enVista = useInView(caja, { once: true, amount: 0.35 });

  useEffect(() => {
    const nodo = caja.current;
    if (!nodo) return;
    const observador = new ResizeObserver(([e]) => setAncho(Math.max(260, Math.round(e.contentRect.width))));
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  // Barrido de entrada: 0 → 1 una vez, cuando la gráfica llega a la pantalla.
  const entrada = useMotionValue(quieto ? 1 : 0);
  const [terminada, setRevelada] = useState(false);
  const revelada = quieto || terminada;
  useEffect(() => {
    if (!enVista && !quieto) return;
    if (quieto) {
      entrada.jump(1);
      return;
    }
    const control = animate(entrada, 1, { duration: DIBUJO, ease: CURVA_SALIDA, onComplete: () => setRevelada(true) });
    return () => control.stop();
  }, [enVista, quieto, entrada]);

  const datos = [...puntos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const n = datos.length;

  // Escalas.
  const margen = { arriba: 22, derecha: 18, abajo: 28, izquierda: 46 };
  const anchoUtil = ancho - margen.izquierda - margen.derecha;
  const altoUtil = alto - margen.arriba - margen.abajo;
  const tiempos = datos.map((p) => new Date(p.fecha).getTime());
  const t0 = tiempos[0] ?? 0;
  const t1 = tiempos.at(-1) ?? 1;
  const valores = [...datos.map((p) => p.valor), ...(referencia ? [referencia.valor] : [])];
  const { min, max, marcas } = escala(valores.length ? Math.min(...valores) : 0, valores.length ? Math.max(...valores) : 1);
  const x = (t: number) => margen.izquierda + (t1 === t0 ? anchoUtil / 2 : ((t - t0) / (t1 - t0)) * anchoUtil);
  const y = (v: number) => margen.arriba + altoUtil - ((v - min) / (max - min)) * altoUtil;
  const xs = tiempos.map(x);
  const ys = datos.map((p) => y(p.valor));
  const ruta = datos.map((_, i) => `${i ? "L" : "M"}${xs[i].toFixed(1)},${ys[i].toFixed(1)}`).join(" ");
  const base = margen.arriba + altoUtil;
  const area = n > 1 ? `${ruta} L${xs[n - 1].toFixed(1)},${base} L${xs[0].toFixed(1)},${base} Z` : "";
  const ultimo = n - 1;
  const mejor = datos.reduce((b, p, i) => (p.record && (b === -1 || p.valor >= datos[b].valor) ? i : b), -1);
  const conPuntos = n <= 48;

  // Cursor: la posición objetivo es exacta; lo que se ve la sigue con un resorte corto (o salta).
  const cursorX = useMotionValue(0);
  const cursorY = useMotionValue(0);
  const rotuloX = useMotionValue(0);
  const resorte = { stiffness: 900, damping: 60, mass: 0.6 };
  const suaveX = useSpring(cursorX, resorte);
  const suaveY = useSpring(cursorY, resorte);
  const suaveRotulo = useSpring(rotuloX, resorte);
  const anchoRotulo = 150;
  const indice = activo !== null && activo < n ? activo : null;
  useEffect(() => {
    if (indice === null) return;
    const destinoRotulo = Math.min(Math.max(xs[indice] - anchoRotulo / 2, 0), ancho - anchoRotulo);
    // Primera aparición o reducido: sin viaje desde 0.
    const saltar = quieto || cursorX.get() === 0;
    for (const [mv, suave, v] of [
      [cursorX, suaveX, xs[indice]],
      [cursorY, suaveY, ys[indice]],
      [rotuloX, suaveRotulo, destinoRotulo],
    ] as const) {
      mv.set(v);
      if (saltar) suave.jump(v);
    }
  });

  const actual = indice !== null ? datos[indice] : null;
  const previo = indice !== null && indice > 0 ? datos[indice - 1] : null;
  const masCercano = (px: number) => xs.reduce((b, xi, i) => (Math.abs(xi - px) < Math.abs(xs[b] - px) ? i : b), 0);
  const etiquetasX = n < 2 ? [0] : ancho > 440 && n > 2 ? [0, Math.floor(ultimo / 2), ultimo] : [0, ultimo];
  const fraccion = (i: number) => (n < 2 ? 1 : (xs[i] - margen.izquierda) / anchoUtil);

  if (!n) return null;

  return (
    <figure className="m-0 min-w-0">
      <div ref={caja} className="relative w-full min-w-0">
        <svg
          viewBox={`0 0 ${ancho} ${alto}`}
          width="100%"
          height={alto}
          role="img"
          aria-label={`${titulo}: de ${numero(datos[0].valor, decimales)} a ${numero(datos[ultimo].valor, decimales)} ${unidad} entre el ${fechaCorta(datos[0].fecha)} y el ${fechaCorta(datos[ultimo].fecha)}${mejor >= 0 ? `; récord ${numero(datos[mejor].valor, decimales)} ${unidad} el ${fechaCorta(datos[mejor].fecha)}` : ""}. Usa las flechas para recorrer los puntos.`}
          aria-describedby={idTabla}
          tabIndex={0}
          className="block touch-pan-y select-none rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-offset-2"
          onPointerMove={(e) => setActivo(masCercano(((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.getBoundingClientRect().width) * ancho))}
          onPointerDown={(e) => setActivo(masCercano(((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.getBoundingClientRect().width) * ancho))}
          onPointerLeave={() => setActivo(null)}
          onFocus={() => setActivo(ultimo)}
          onBlur={() => setActivo(null)}
          onKeyDown={(e) => {
            const mover: Record<string, (a: number) => number> = {
              ArrowLeft: (a) => a - 1,
              ArrowRight: (a) => a + 1,
              Home: () => 0,
              End: () => ultimo,
            };
            if (e.key === "Escape") return setActivo(null);
            if (!mover[e.key]) return;
            e.preventDefault();
            setActivo((a) => Math.min(ultimo, Math.max(0, mover[e.key](a ?? ultimo))));
          }}
        >
          <defs>
            {/* Barrido de la entrada: descubre área y meta a la par del trazo. */}
            <clipPath id={`${idClip}-barrido`}>
              <Barrido entrada={entrada} x={margen.izquierda - 6} ancho={anchoUtil + 12} alto={alto} />
            </clipPath>
          </defs>

          {/* Reglas del eje Y: las que siguen se deslizan, las nuevas aparecen, las que sobran se van. */}
          <AnimatePresence initial={false}>
            {marcas.map((v) => (
              <m.g
                key={v}
                initial={{ opacity: 0, y: y(v) }}
                animate={{ opacity: 1, y: y(v) }}
                exit={{ opacity: 0 }}
                transition={{ duration: CAMBIO, ease: CURVA_MOVIMIENTO, opacity: { duration: 0.2, ease: CURVA_SALIDA } }}
              >
                <line x1={margen.izquierda} x2={ancho - margen.derecha} y1={0} y2={0} className="stroke-linea" strokeWidth="1" />
                <text x={margen.izquierda - 8} y={0} dy="0.32em" textAnchor="end" className="cifra fill-tenue text-[10.5px]">
                  {numero(v, decimalesEje(max - min))}
                </text>
              </m.g>
            ))}
          </AnimatePresence>
          <line x1={margen.izquierda} x2={ancho - margen.derecha} y1={base} y2={base} className="stroke-linea-fuerte/60" strokeWidth="1" />

          <AnimatePresence initial={false}>
            {etiquetasX.map((i) => (
              <m.text
                key={`${clave}-${datos[i].fecha}-${i}`}
                x={xs[i]}
                y={alto - 8}
                textAnchor={i === 0 && n > 1 ? "start" : i === ultimo && n > 1 ? "end" : "middle"}
                className="cifra fill-tenue text-[10.5px] uppercase"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.2, delay: 0.12, ease: CURVA_SALIDA }}
              >
                {fechaSinAnio(datos[i].fecha)}
              </m.text>
            ))}
          </AnimatePresence>

          {referencia && (
            // El recorte va en un grupo quieto: en el que se desliza, el recorte se movería con él.
            <g aria-hidden clipPath={`url(#${idClip}-barrido)`}>
              <m.g initial={false} animate={{ y: y(referencia.valor) }} transition={{ duration: CAMBIO, ease: CURVA_MOVIMIENTO }}>
                <line x1={margen.izquierda} x2={ancho - margen.derecha} y1={0} y2={0} className="stroke-linea-fuerte" strokeWidth="1" strokeDasharray="4 4" />
                <text x={ancho - margen.derecha} y={-6} textAnchor="end" className="etiqueta fill-grafito text-[10px]">
                  {referencia.etiqueta}
                </text>
              </m.g>
            </g>
          )}

          {/* Trazo y área: cada conjunto de datos tiene el suyo; el viejo se apaga mientras el nuevo se dibuja. */}
          <AnimatePresence initial={false}>
            <Trazo
              key={clave}
              ruta={ruta}
              area={area}
              listo={enVista || quieto}
              primero={!revelada}
              quieto={quieto}
              idClip={`${idClip}-${clave.replace(/[^a-z0-9]/gi, "")}`}
              x={margen.izquierda - 6}
              ancho={anchoUtil + 12}
              alto={alto}
            />
          </AnimatePresence>

          {/* Marcas: por posición en la serie, para que al cambiar de datos se deslicen en vez de remontarse. */}
          <g aria-hidden>
            {datos.map((p, i) => {
              const esUltimo = i === ultimo;
              const tipo = esUltimo ? "ultimo" : p.record ? "record" : conPuntos ? "punto" : null;
              if (!tipo) return null;
              return (
                <Marca
                  key={tipo === "ultimo" ? "ultimo" : `${tipo}-${i}`}
                  x={xs[i]}
                  y={ys[i]}
                  tipo={tipo}
                  fraccion={fraccion(i)}
                  entrada={entrada}
                  revelada={revelada}
                  quieto={quieto}
                />
              );
            })}
            {mejor >= 0 && (
              <RotuloRecord
                key="rotulo-record"
                x={Math.min(Math.max(xs[mejor], margen.izquierda + 40), ancho - margen.derecha - 40)}
                y={ys[mejor]}
                texto={`Récord ${numero(datos[mejor].valor, decimales)}`}
                fraccion={fraccion(mejor)}
                entrada={entrada}
                quieto={quieto}
              />
            )}
          </g>

          {/* Cursor. */}
          <g aria-hidden className={`transition-opacity duration-150 ease-salida ${actual ? "opacity-100" : "opacity-0"}`}>
            <m.line x1={0} x2={0} y1={margen.arriba} y2={base} style={{ x: suaveX }} className="stroke-linea-fuerte" strokeWidth="1" strokeDasharray="2 3" />
            <m.circle cx={0} cy={0} r="6" style={{ x: suaveX, y: suaveY }} className="fill-tinta stroke-superficie" strokeWidth="2.5" />
          </g>
          {/* Área de toque: todo el lienzo (la cruz busca el punto más cercano en X). */}
          <rect x={0} y={0} width={ancho} height={alto} fill="transparent" />
        </svg>

        <m.div
          aria-hidden
          className={`pointer-events-none absolute top-0 left-0 rounded-[var(--radius-control)] bg-superficie px-2.5 py-1.5 text-xs shadow-flotante ring-1 ring-linea transition-opacity duration-150 ease-salida ${
            actual ? "opacity-100" : "opacity-0"
          }`}
          style={{ x: suaveRotulo, width: anchoRotulo }}
        >
          <p className="flex items-baseline gap-1 leading-none text-tinta">
            <CifraAnimada valor={actual?.valor ?? null} decimales={decimales} className="cifra-display text-[1.375rem]" />
            <span className="font-mono text-[0.7rem] text-tenue">{unidad}</span>
            {actual?.record && <span className="etiqueta ml-auto text-grafito">Récord</span>}
          </p>
          <p className="cifra mt-1 text-tenue">{actual ? fechaCorta(actual.fecha) : ""}</p>
          {actual && previo && <p className="cifra text-tenue">{signo(actual.valor - previo.valor, decimales)}</p>}
          {actual?.nota && <p className="truncate text-tenue">{actual.nota}</p>}
        </m.div>
        <p className="sr-only" aria-live="polite">
          {actual ? `${fechaCorta(actual.fecha)}: ${numero(actual.valor, decimales)} ${unidad}${actual.record ? ", récord personal" : ""}${actual.nota ? `. ${actual.nota}` : ""}` : ""}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <details className="plegable text-sm">
          <summary className="etiqueta inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-chip)] transition-colors duration-150 hover:text-tinta">
            Ver datos <span className="cifra normal-case">· {n}</span>
          </summary>
          <table id={idTabla} className="mt-2 w-full min-w-64 text-left text-sm">
            <caption className="sr-only">{titulo}</caption>
            <thead>
              <tr className="border-b border-linea">
                <th scope="col" className="etiqueta py-1.5 pr-4 font-medium">Fecha</th>
                <th scope="col" className="etiqueta py-1.5 text-right font-medium">{unidad}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {[...datos].reverse().map((p, i) => (
                <tr key={p.fecha + i}>
                  <td className="cifra py-1.5 pr-4 text-grafito">{fechaCorta(p.fecha)}</td>
                  <td className="cifra py-1.5 text-right">
                    {numero(p.valor, decimales)}
                    {p.record && <span className="etiqueta ml-2">récord</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <p aria-hidden className="etiqueta flex items-center gap-3">
          {mejor >= 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-[1px] bg-tinta" /> Récord
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-acento" /> Último
          </span>
        </p>
      </div>
    </figure>
  );
}

/** Rectángulo del recorte que se abre de izquierda a derecha con el valor de entrada. */
function Barrido({ entrada, x, ancho, alto }: { entrada: MotionValue<number>; x: number; ancho: number; alto: number }) {
  return <m.rect x={x} y={0} width={ancho} height={alto} style={{ scaleX: entrada, originX: 0, transformBox: "fill-box" }} />;
}

/**
 * Trazo de un conjunto de datos. Se dibuja al montarse (la primera vez a la par del barrido de
 * entrada; después, en {@link CAMBIO}) y se apaga al salir. Su área se descubre con el mismo avance.
 */
function Trazo({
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
function Marca({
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
function RotuloRecord({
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

/** Escala con marcas redondas (1, 2, 2,5 o 5 × 10ⁿ), con aire arriba y abajo. */
function escala(minimo: number, maximo: number) {
  let lo = minimo;
  let hi = maximo;
  if (hi - lo < 1e-9) {
    lo -= Math.max(1, Math.abs(lo) * 0.05);
    hi += Math.max(1, Math.abs(hi) * 0.05);
  }
  const holgura = (hi - lo) * 0.12;
  lo -= holgura;
  hi += holgura;
  const crudo = (hi - lo) / 4;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * potencia).find((p) => p >= crudo) ?? crudo;
  const min = Math.floor(lo / paso) * paso;
  const max = Math.ceil(hi / paso) * paso;
  const marcas: number[] = [];
  for (let v = min; v <= max + paso / 2; v += paso) marcas.push(Math.round(v * 1000) / 1000);
  return { min, max, marcas };
}

const decimalesEje = (rango: number) => (rango < 5 ? 1 : 0);
const signo = (v: number, decimales: number) =>
  Math.abs(v) < 10 ** -decimales / 2 ? "sin cambio" : `${v > 0 ? "+" : "−"}${numero(Math.abs(v), decimales)} vs anterior`;
