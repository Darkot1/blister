"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { Copy, Eraser, Undo2 } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { CabeceraTarjeta, claseSegmentado, claseSegmento, Tarjeta } from "@/components/ui/tarjeta";
import {
  celdasDeFranjas,
  claveCelda,
  DIAS_SEMANA,
  DURACIONES,
  duracionMasUsada,
  franjasDeCeldas,
  hayBordesSueltos,
  horaLegible,
  iniciosDeTurno,
  minutosDe,
  pasoPara,
  textoHora,
} from "@/lib/reservas";
import type { HorarioReservaFila } from "@/lib/supabase/tipos-bd";
import { guardarHorario } from "./reservas-acciones";

type Franja = Pick<HorarioReservaFila, "id" | "dia_semana" | "desde" | "hasta" | "duracion_minutos">;

const CORTO = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const INICIO_DIA = 5 * 60;
const FIN_DIA = 23 * 60;

/**
 * Horas libres del entrenador para que sus alumnos reserven desde su app: una grilla de la semana donde
 * toca (o arrastra con el mouse) las horas en que atiende. Las celdas seguidas forman una franja y cada
 * turno muestra a qué hora empieza, así se ve el último. Se guarda todo junto con un botón.
 */
export function TarjetaReservas({ franjas }: { franjas: Franja[] }) {
  // El tamaño de celda y la ventana se fijan al abrir: guardar no debe cambiar la grilla bajo el dedo.
  const [paso] = useState(() => pasoPara(franjas));
  const inicial = useMemo(() => celdasDeFranjas(franjas, paso), [franjas, paso]);
  const duracionInicial = useMemo(() => duracionMasUsada(franjas), [franjas]);
  const mezcladas = new Set(franjas.map((f) => f.duracion_minutos)).size > 1;
  const [sueltas] = useState(() => hayBordesSueltos(franjas, pasoPara(franjas)));

  const [celdas, setCeldas] = useState<Set<string>>(inicial);
  const [duracion, setDuracion] = useState(duracionInicial);
  const [resultado, setResultado] = useState<{ ok?: boolean; error?: string }>({});
  const [pendiente, iniciar] = useTransition();

  // Ventana visible: de 5 a. m. a 11 p. m., más lo que ya tuviera abierto fuera de ella.
  const [[desde, hasta]] = useState(() => {
    let d = INICIO_DIA;
    let h = FIN_DIA;
    for (const f of franjas) {
      d = Math.min(d, Math.floor(minutosDe(f.desde) / 60) * 60);
      h = Math.max(h, Math.ceil(minutosDe(f.hasta) / 60) * 60);
    }
    return [d, Math.min(h, 24 * 60)] as const;
  });
  const filas = useMemo(() => {
    const lista: number[] = [];
    for (let m = desde; m < hasta; m += paso) lista.push(m);
    return lista;
  }, [desde, hasta, paso]);

  const nuevas = useMemo(() => franjasDeCeldas(celdas, paso), [celdas, paso]);
  const cambiado =
    JSON.stringify(nuevas) !== JSON.stringify(franjasDeCeldas(inicial, paso)) ||
    (nuevas.length > 0 && duracion !== duracionInicial);

  // Por día: dónde empieza cada turno y qué celdas quedan sobrando (no alcanzan para un turno).
  const resumen = useMemo(() => {
    // Celda → minuto del turno que empieza en ella; celdas que quedan después del último turno.
    const inicios = new Map<string, number>();
    const sobrantes = new Set<string>();
    const dias = DIAS_SEMANA.map((d) => {
      const propias = nuevas.filter((f) => f.dia_semana === d.valor);
      const bloques = propias.map((f) => {
        const turnos = iniciosDeTurno(f.desde, f.hasta, duracion);
        for (const t of turnos) inicios.set(claveCelda(d.valor, Math.floor(t / paso) * paso), t);
        const finTurnos = minutosDe(f.desde) + turnos.length * duracion;
        for (let m = Math.ceil(finTurnos / paso) * paso; m < minutosDe(f.hasta); m += paso) sobrantes.add(claveCelda(d.valor, m));
        const sobra = minutosDe(f.hasta) - finTurnos;
        return { ...f, turnos, sobra };
      });
      return { ...d, bloques };
    });
    return { dias, inicios, sobrantes };
  }, [nuevas, duracion, paso]);
  const totalTurnos = resumen.dias.reduce((n, d) => n + d.bloques.reduce((k, b) => k + b.turnos.length, 0), 0);
  const conSobra = resumen.dias.some((d) => d.bloques.some((b) => b.sobra > 0));
  const sinTurno = resumen.dias.some((d) => d.bloques.some((b) => b.turnos.length === 0));

  // Si sale con cambios sin guardar, el navegador pregunta antes de cerrar o recargar.
  useEffect(() => {
    if (!cambiado) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [cambiado]);

  function marcar(clave: string, valor: boolean) {
    setResultado({});
    setCeldas((antes) => {
      if (antes.has(clave) === valor) return antes;
      const siguiente = new Set(antes);
      if (valor) siguiente.add(clave);
      else siguiente.delete(clave);
      return siguiente;
    });
  }

  // Con mouse o lápiz se pinta arrastrando; en el celular se toca celda por celda (así la página se
  // sigue desplazando con el dedo).
  const pintando = useRef<boolean | null>(null);
  const ultimoPuntero = useRef<string | null>(null);
  useEffect(() => {
    const soltar = () => {
      pintando.current = null;
      setTimeout(() => (ultimoPuntero.current = null), 0);
    };
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => {
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
  }, []);

  // Al abrir, la grilla se desplaza hasta las primeras horas abiertas (o las 6 a. m.).
  const contenedor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const minutos = [...inicial].map((c) => Number(c.split("-")[1]));
    const objetivo = minutos.length ? Math.min(...minutos) : 6 * 60;
    const fila = Math.max(0, Math.floor((objetivo - desde) / paso) - 1);
    contenedor.current?.scrollTo({ top: fila * 28 });
    // Solo al montar: después se mueve quien la usa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Foco itinerante: la grilla es una sola parada de tabulador y se recorre con las flechas.
  const prefijo = useId();
  const [foco, setFoco] = useState(() => claveCelda(1, filas.find((m) => m >= 6 * 60) ?? filas[0]));
  function moverFoco(dia: number, fila: number) {
    const d = Math.min(7, Math.max(1, dia));
    const f = Math.min(filas.length - 1, Math.max(0, fila));
    const clave = claveCelda(d, filas[f]);
    setFoco(clave);
    document.getElementById(`${prefijo}-${clave}`)?.focus();
  }

  function copiarASemana(origen: number) {
    setResultado({});
    setCeldas((antes) => {
      const siguiente = new Set([...antes].filter((c) => !/^[1-5]-/.test(c) || c.startsWith(`${origen}-`)));
      for (const c of antes) {
        if (!c.startsWith(`${origen}-`)) continue;
        const minuto = c.split("-")[1];
        for (let d = 1; d <= 5; d++) siguiente.add(`${d}-${minuto}`);
      }
      return siguiente;
    });
  }

  function guardar() {
    setResultado({});
    iniciar(async () => {
      setResultado(await guardarHorario({ duracion_minutos: duracion, franjas: nuevas }));
    });
  }

  function descartar() {
    setCeldas(inicial);
    setDuracion(duracionInicial);
    setResultado({});
  }

  const primerDiaConHoras = resumen.dias.find((d) => d.bloques.length > 0);

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-reservas">
        <CabeceraTarjeta id="titulo-reservas" titulo="Horario de reservas" />
        <div className="space-y-5 p-5">
          <p className="text-sm text-grafito">
            Toca las horas en que atiendes; con el mouse también puedes arrastrar. Tus alumnos reservan esos turnos desde su app, con
            al menos 3 horas de anticipación.
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-sm font-medium text-grafito" id={`${prefijo}-duracion`}>
              Cada turno dura
            </span>
            <div role="radiogroup" aria-labelledby={`${prefijo}-duracion`} className={claseSegmentado}>
              {DURACIONES.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={duracion === d}
                  onClick={() => {
                    setDuracion(d);
                    setResultado({});
                  }}
                  className={claseSegmento(duracion === d)}
                >
                  <span className="cifra">{d}</span> min
                </button>
              ))}
            </div>
          </div>
          {sueltas && (
            <p className="text-xs text-aviso">
              Algunas de tus franjas no empezaban o terminaban en un cuarto de hora. En la grilla se ven ajustadas hacia adentro, y
              así se guardan si cambias algo.
            </p>
          )}
          {mezcladas && (
            <p className="text-xs text-aviso">
              Tenías franjas con turnos de distinta duración. Al guardar, todas quedan de {duracion} minutos.
            </p>
          )}

          {/* Grilla: columna de horas + 7 días. Las celdas son de {paso} minutos. */}
          <div
            ref={contenedor}
            className="max-h-[30rem] select-none overflow-auto overscroll-contain rounded-[var(--radius-control)] ring-1 ring-linea"
            onPointerLeave={() => (pintando.current = null)}
          >
            <div className="grid min-w-[30rem] grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]">
              <div className="sticky top-0 left-0 z-20 border-b border-linea bg-superficie" />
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
                      const inicio = resumen.inicios.get(clave);
                      const sobra = resumen.sobrantes.has(clave);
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
                            ultimoPuntero.current = e.pointerType;
                            if (e.pointerType === "touch") return;
                            e.preventDefault();
                            const valor = !activa;
                            pintando.current = valor;
                            marcar(clave, valor);
                            setFoco(clave);
                          }}
                          onPointerEnter={() => {
                            if (pintando.current !== null) marcar(clave, pintando.current);
                          }}
                          onClick={() => {
                            if (ultimoPuntero.current && ultimoPuntero.current !== "touch") return;
                            marcar(clave, !activa);
                          }}
                          onKeyDown={(e) => {
                            const mov: Record<string, [number, number]> = {
                              ArrowUp: [0, -1],
                              ArrowDown: [0, 1],
                              ArrowLeft: [-1, 0],
                              ArrowRight: [1, 0],
                            };
                            const m = mov[e.key];
                            if (!m) return;
                            e.preventDefault();
                            moverFoco(d.valor + m[0], f + m[1]);
                          }}
                          className={`relative h-7 border-l border-linea text-left text-[0.6875rem] leading-none transition-colors duration-100 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-acento ${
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
                            <span className="cifra pointer-events-none absolute top-1 left-1.5">{horaTurno(inicio)}</span>
                          )}
                        </button>
                      );
                    })}
                  </FilaGrilla>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {primerDiaConHoras && (
              <Boton type="button" variante="secundario" className="h-9 px-3" onClick={() => copiarASemana(primerDiaConHoras.valor)}>
                <Copy aria-hidden className="size-4" /> Repetir el {primerDiaConHoras.nombre.toLowerCase()} de lunes a viernes
              </Boton>
            )}
            {celdas.size > 0 && (
              <Boton
                type="button"
                variante="fantasma"
                className="h-9 px-3"
                onClick={() => {
                  setCeldas(new Set());
                  setResultado({});
                }}
              >
                <Eraser aria-hidden className="size-4" /> Borrar todo
              </Boton>
            )}
          </div>

          {/* Resumen legible: lo que verán los alumnos, con el último turno de cada día. */}
          <div>
            <h3 className="text-sm font-semibold">
              {totalTurnos ? `${totalTurnos} turnos a la semana` : "Todavía no abres horas"}
            </h3>
            {totalTurnos === 0 && (
              <p className="mt-1 text-sm text-tenue">Mientras no haya ninguna, tus alumnos no ven la opción de reservar.</p>
            )}
            <ul className="mt-2 space-y-1.5 text-sm">
              {resumen.dias
                .filter((d) => d.bloques.length > 0)
                .map((d) => (
                  <li key={d.valor} className="flex flex-wrap gap-x-2">
                    <span className="w-20 shrink-0 font-medium">{d.nombre}</span>
                    <span className="min-w-0 flex-1 text-grafito">
                      {d.bloques
                        .map((b) =>
                          b.turnos.length
                            ? `${horaLegible(b.desde)} a ${horaLegible(b.hasta)}: ${b.turnos.length} ${b.turnos.length === 1 ? "turno" : "turnos"}, el último a las ${horaLegible(textoHora(b.turnos.at(-1)!))}`
                            : `${horaLegible(b.desde)} a ${horaLegible(b.hasta)}: no alcanza para un turno`,
                        )
                        .join(" · ")}
                    </span>
                  </li>
                ))}
            </ul>
            {conSobra && (
              <p className="mt-2 text-xs text-aviso">
                Las horas en amarillo no alcanzan para un turno completo de {duracion} minutos: nadie podrá reservarlas.
              </p>
            )}
          </div>

          {resultado.error && <Aviso>{resultado.error}</Aviso>}
          {sinTurno && !resultado.error && (
            <p className="text-sm text-aviso">Quita o alarga las horas donde no alcanza un turno para poder guardar.</p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-linea pt-4">
            <Boton type="button" onClick={guardar} disabled={!cambiado || pendiente || sinTurno}>
              {pendiente ? "Guardando…" : "Guardar horario"}
            </Boton>
            {cambiado && !pendiente && (
              <Boton type="button" variante="fantasma" onClick={descartar}>
                <Undo2 aria-hidden className="size-4" /> Descartar cambios
              </Boton>
            )}
            <p role="status" className="text-sm">
              {resultado.ok ? (
                <span className="text-exito">Listo, tus alumnos ya ven este horario.</span>
              ) : cambiado ? (
                <span className="text-tenue">Tienes cambios sin guardar.</span>
              ) : null}
            </p>
          </div>
        </div>
      </section>
    </Tarjeta>
  );
}

/** Rótulo de la fila (solo en las horas en punto) seguido de sus 7 celdas. */
function FilaGrilla({ minuto, enPunto, children }: { minuto: number; enPunto: boolean; children: React.ReactNode }) {
  const h = Math.floor(minuto / 60) % 24;
  return (
    <>
      <div className={`sticky left-0 z-10 h-7 bg-superficie pr-2 text-right ${enPunto ? "border-t border-linea" : ""}`}>
        {enPunto && (
          <span className="cifra block pt-1 text-[0.6875rem] whitespace-nowrap text-tenue">
            {h % 12 || 12} {h < 12 ? "a. m." : "p. m."}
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
