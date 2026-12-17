"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DIAS_SEMANA, claveCelda, horaLegible, textoHora } from "@/lib/reservas";

const CORTO = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const FLECHAS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * La semana en celdas: un toque abre o quita un turno completo; con mouse o lápiz también se arrastra.
 * Es una sola parada de tabulador y se recorre con las flechas.
 */
export function GrillaTurnos({
  celdas,
  filas,
  inicios,
  sobrantes,
  desplazarA,
  alMarcar,
  alTocar,
}: {
  celdas: Set<string>;
  filas: number[];
  /** Celda → minuto del turno que empieza en ella. */
  inicios: Map<string, number>;
  /** Celdas que no alcanzan para un turno. */
  sobrantes: Set<string>;
  /** Minuto que queda a la vista al abrir. */
  desplazarA: number;
  alMarcar: (clave: string, valor: boolean) => void;
  alTocar: (dia: number, minuto: number) => void;
}) {
  // En el celular no se arrastra: así la página se sigue desplazando con el dedo.
  const arrastre = useRef<{ valor: boolean; origen: string; movido: boolean } | null>(null);
  const huboArrastre = useRef(false);
  useEffect(() => {
    const soltar = () => {
      if (arrastre.current?.movido) {
        huboArrastre.current = true;
        setTimeout(() => (huboArrastre.current = false), 0);
      }
      arrastre.current = null;
    };
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => {
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
  }, []);

  const contenedor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const paso = filas[1] - filas[0];
    const fila = filas[Math.max(0, Math.floor((desplazarA - filas[0]) / paso) - 1)];
    const rotulo = contenedor.current?.querySelector<HTMLElement>(`[data-minuto="${fila}"]`);
    const cabecera = contenedor.current?.querySelector<HTMLElement>("[data-cabecera]")?.offsetHeight ?? 0;
    if (rotulo) contenedor.current?.scrollTo({ top: rotulo.offsetTop - cabecera });
    // Solo al montar: después se mueve quien la usa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prefijo = useId();
  const [foco, setFoco] = useState(() => claveCelda(1, filas.find((m) => m >= 6 * 60) ?? filas[0]));
  function moverFoco(dia: number, fila: number) {
    const d = Math.min(7, Math.max(1, dia));
    const f = Math.min(filas.length - 1, Math.max(0, fila));
    const clave = claveCelda(d, filas[f]);
    setFoco(clave);
    document.getElementById(`${prefijo}-${clave}`)?.focus();
  }

  return (
        <div
      ref={contenedor}
      className="relative -mx-4 max-h-[65vh] select-none overflow-auto overscroll-contain border-y border-linea sm:mx-0 sm:max-h-[30rem] sm:rounded-[var(--radius-control)] sm:border-0 sm:ring-1 sm:ring-linea"
      onPointerLeave={() => (arrastre.current = null)}
    >
      {/* En el celular la grilla ocupa todo el ancho y no se desplaza de lado: 7 días caben en pantalla. */}
      <div className="grid grid-cols-[2.5rem_repeat(7,minmax(0,1fr))] sm:min-w-[30rem] sm:grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]">
        <div data-cabecera className="sticky top-0 left-0 z-20 border-b border-linea bg-superficie" />
        {CORTO.map((nombre, i) => (
          <div
            key={nombre}
            className="sticky top-0 z-10 border-b border-l border-linea bg-superficie py-2 text-center text-xs font-semibold text-grafito"
          >
            <abbr title={DIAS_SEMANA[i].nombre} className="no-underline">
              {nombre}
            </abbr>
          </div>
        ))}
        {filas.map((minuto, f) => {
          const enPunto = minuto % 60 === 0;
          return (
            <FilaGrilla key={minuto} minuto={minuto} enPunto={enPunto}>
              {DIAS_SEMANA.map((d) => {
                const clave = claveCelda(d.valor, minuto);
                const activa = celdas.has(clave);
                const inicio = inicios.get(clave);
                const sobra = sobrantes.has(clave);
                return (
                  <button
                    key={clave}
                    id={`${prefijo}-${clave}`}
                    type="button"
                    tabIndex={clave === foco ? 0 : -1}
                    aria-pressed={activa}
                    aria-label={`${d.nombre}, ${horaLegible(textoHora(minuto))}${inicio !== undefined ? `, empieza un turno a las ${horaLegible(textoHora(inicio))}` : ""}${sobra ? ", no alcanza para un turno" : ""}`}
                    onFocus={() => setFoco(clave)}
                    onPointerDown={(e) => {
                      if (e.pointerType === "touch") return;
                      e.preventDefault();
                      arrastre.current = { valor: !activa, origen: clave, movido: false };
                      setFoco(clave);
                    }}
                    onPointerEnter={() => {
                      const a = arrastre.current;
                      if (!a || (clave === a.origen && !a.movido)) return;
                      if (!a.movido) {
                        a.movido = true;
                        alMarcar(a.origen, a.valor);
                      }
                      alMarcar(clave, a.valor);
                    }}
                    onClick={() => {
                      if (huboArrastre.current) return;
                      alTocar(d.valor, minuto);
                      setFoco(clave);
                    }}
                    onKeyDown={(e) => {
                      const m = FLECHAS[e.key];
                      if (!m) return;
                      e.preventDefault();
                      moverFoco(d.valor + m[0], f + m[1]);
                    }}
                    className={`relative h-9 touch-manipulation border-l border-linea text-left text-[0.625rem] leading-none sm:h-7 sm:text-[0.6875rem] transition-colors duration-100 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-acento ${
                      enPunto ? "border-t border-t-linea" : "border-t border-t-linea/40"
                    } ${
                      sobra
                        ? "bg-aviso/25 text-aviso"
                        : activa
                          ? "bg-tinta text-sobre-tinta"
                          : "hover:bg-hueso"
                    }`}
                  >
                    {inicio !== undefined && (
                      <span className="cifra pointer-events-none absolute top-1 left-1 sm:left-1.5">{horaTurno(inicio)}</span>
                    )}
                  </button>
                );
              })}
            </FilaGrilla>
          );
        })}
      </div>
    </div>
  );
}

/** Rótulo de la fila (solo en las horas en punto) seguido de sus 7 celdas. */
function FilaGrilla({ minuto, enPunto, children }: { minuto: number; enPunto: boolean; children: ReactNode }) {
  const h = Math.floor(minuto / 60) % 24;
  return (
    <>
      <div
        data-minuto={minuto}
        className={`sticky left-0 z-10 h-9 bg-superficie pr-1 text-right sm:h-7 sm:pr-2 ${enPunto ? "border-t border-linea" : ""}`}
      >
        {enPunto && (
          <span className="cifra block pt-1 text-[0.625rem] whitespace-nowrap text-tenue sm:text-[0.6875rem]">
            {h % 12 || 12}
            <span className="sm:hidden"> {h < 12 ? "am" : "pm"}</span>
            <span className="hidden sm:inline"> {h < 12 ? "a. m." : "p. m."}</span>
          </span>
        )}
      </div>
      {children}
    </>
  );
}

/** Hora de inicio de un turno dentro de su celda, sin el sufijo para que quepa: 405 → "6:45". */
function horaTurno(minuto: number) {
  const h = Math.floor(minuto / 60) % 24;
  return `${h % 12 || 12}:${String(minuto % 60).padStart(2, "0")}`;
}
