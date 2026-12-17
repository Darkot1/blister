"use client";

import { useRef, useState, useTransition } from "react";
import { Check, CheckCheck, Minus, Plus, RotateCcw } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { Tarjeta } from "@/components/ui/tarjeta";
import { numero } from "@/lib/formato";
import type { EjercicioDeSesion, Serie } from "@/lib/entrenamiento/sesiones";
import { agregarSerie, guardarSeries, quitarSerie, reabrirSesion, terminarSesion } from "../acciones";

type Edicion = { peso: string; repeticiones: string; completada: boolean };

/** Si la acción ni siquiera llega al servidor (sin señal en el gimnasio). */
const SIN_RED = "Sin conexión: no se pudo guardar. Revisa la señal y toca Reintentar.";

/** Con coma decimal, como se escribe en Colombia ("52,5"); al guardar se aceptan coma o punto. */
const texto = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));
const aNumero = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};
/** "8-12" → 8: al marcar una serie sin repeticiones se toma lo pedido. */
const repsObjetivo = (r: string | null | undefined) => {
  const n = Number.parseInt(r ?? "", 10);
  return Number.isFinite(n) ? n : null;
};
const dosCifras = (n: number) => String(n).padStart(2, "0");

/** Columnas de la planilla de series: número, kilos, repeticiones y el sello de "hecha". */
const COLUMNAS = "grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] sm:gap-3";

/** Campo de cifra de la planilla: grande, mono, centrado; al tocarlo se selecciona para escribir encima. */
const claseCifra =
  "cifra h-12 w-full min-w-0 rounded-[var(--radius-control)] border border-linea-fuerte/70 bg-fondo/40 px-2 text-center text-lg text-tinta placeholder:text-tenue/70 " +
  "transition-[border-color,box-shadow] duration-150 ease-salida hover:border-linea-fuerte focus:border-acento focus:ring-[3px] focus:ring-acento/20 focus:outline-none disabled:opacity-60";

/**
 * Sello de "hecha": placa casi cuadrada. Sin marcar, el ✓ queda tenue como pista; al marcarla el ✓ cae en su
 * sitio desde un poco más grande (como el sello de la planilla), seco, sin rebote.
 */
function MarcaHecha({
  hecha,
  quieto,
  fallida,
  onClick,
  ...props
}: { hecha: boolean; quieto: boolean; fallida: boolean } & React.ComponentProps<"button">) {
  // Solo se anima lo que el entrenador acaba de tocar, no lo que ya venía marcado al abrir la sesión.
  const [tocada, setTocada] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={hecha}
      onClick={(e) => {
        setTocada(true);
        onClick?.(e);
      }}
      className={`tactil grid size-11 place-items-center justify-self-end rounded-[var(--radius-control)] border transition-[background-color,border-color,color,transform] duration-150 ease-salida active:scale-[0.94] ${
        hecha ? "border-tinta bg-tinta text-sobre-tinta" : "border-linea-fuerte/70 text-tenue/70 hover:border-tinta hover:text-tinta"
      } ${fallida ? "ring-2 ring-peligro ring-offset-2 ring-offset-superficie" : ""}`}
      {...props}
    >
      <m.svg
        key={hecha ? "si" : "no"}
        aria-hidden
        viewBox="0 0 24 24"
        initial={hecha && tocada && !quieto ? { opacity: 0, scale: 1.4 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: CURVA_SALIDA }}
        className={`size-5 fill-none stroke-current [stroke-linecap:square] [stroke-width:2.75] ${hecha ? "" : "opacity-50"}`}
      >
        <path d="M20 6 9 17l-5-5" />
      </m.svg>
    </button>
  );
}

/** "80 kg × 8 · 8 · 7" (mismas cargas) o "80×8 · 85×6" (cargas distintas). */
function resumenSeries(series: Serie[]) {
  if (!series.length) return "";
  const pesos = new Set(series.map((s) => s.peso));
  const unidad = series[0].unidad_peso;
  if (pesos.size === 1 && series[0].peso !== null) return `${numero(series[0].peso)} ${unidad} × ${series.map((s) => s.repeticiones ?? "—").join(" · ")}`;
  return series.map((s) => `${s.peso !== null ? numero(s.peso) : "—"}×${s.repeticiones ?? "—"}`).join(" · ") + ` ${unidad}`;
}

export function RegistroSesion({
  sesionId,
  completada,
  cerrada,
  rpe,
  notas,
  ejercicios,
  avisos = {},
  barra,
}: {
  /** Quién entrena y el enlace a su ficha: va en el marcador fijo, siempre a mano. */
  barra?: React.ReactNode;
  /** Aviso por ejercicio de la sesión (id de sesion_ejercicios) si carga una zona con condición activa. */
  avisos?: Record<string, React.ReactNode>;
  sesionId: string;
  completada: boolean;
  /** Cancelada o "no asistió": se ve pero no se registra. */
  cerrada: string | null;
  rpe: number | null;
  notas: string | null;
  ejercicios: EjercicioDeSesion[];
}) {
  const router = useRouter();
  // Lo que el entrenador cambió y aún puede no estar en las props (se guarda serie a serie).
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [guardando, setGuardando] = useState<Set<string>>(new Set());
  // Series cuyo último cambio no llegó a la base: se muestran y se pueden reintentar.
  const [fallidas, setFallidas] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const quieto = Boolean(useReducedMotion());

  const valor = (s: Serie): Edicion => ediciones[s.id] ?? { peso: texto(s.peso), repeticiones: texto(s.repeticiones), completada: s.completada };
  // Lo último que quedó guardado de cada serie: al salir de un campo solo se guarda si cambió respecto a eso.
  const guardados = useRef(new Map<string, Edicion>());
  const guardado = (s: Serie) => guardados.current.get(s.id) ?? { peso: texto(s.peso), repeticiones: texto(s.repeticiones), completada: s.completada };

  /** Guarda en una sola llamada; lo que falle queda marcado para reintentar (nada se pierde en silencio). */
  const guardarLote = async (items: { s: Serie; nuevo: Edicion }[]) => {
    if (!items.length) return;
    const ids = items.map((i) => i.s.id);
    setEdiciones((e) => ({ ...e, ...Object.fromEntries(items.map((i) => [i.s.id, i.nuevo])) }));
    setGuardando((g) => new Set([...g, ...ids]));
    let resultado: { error?: string; fallidas?: string[] };
    try {
      resultado = await guardarSeries(
        sesionId,
        items.map(({ s, nuevo }) => ({
          serieId: s.id,
          datos: {
            peso: aNumero(nuevo.peso),
            repeticiones: aNumero(nuevo.repeticiones) === null ? null : Math.round(aNumero(nuevo.repeticiones)!),
            rpe: s.rpe,
            completada: nuevo.completada,
          },
        })),
      );
    } catch {
      resultado = { error: SIN_RED, fallidas: ids };
    } finally {
      setGuardando((g) => new Set([...g].filter((id) => !ids.includes(id))));
    }
    const noGuardadas = new Set(resultado.fallidas ?? (resultado.error ? ids : []));
    for (const { s, nuevo } of items) if (!noGuardadas.has(s.id)) guardados.current.set(s.id, nuevo);
    setFallidas((f) => new Set([...[...f].filter((id) => !ids.includes(id)), ...noGuardadas]));
    setError(resultado.error ?? null);
  };

  const guardar = (s: Serie, cambio: Partial<Edicion>) => guardarLote([{ s, nuevo: { ...valor(s), ...cambio } }]);

  /**
   * Lo que se propone para una serie vacía: lo anotado en la serie anterior del mismo ejercicio (en el gimnasio
   * casi siempre se repite la carga) y, si es la primera, lo que pide el plan. Es el texto de ayuda del campo
   * y lo que se anota al marcarla hecha sin escribir nada.
   */
  const sugerencia = (e: EjercicioDeSesion, s: Serie) => {
    const i = e.series.findIndex((x) => x.id === s.id);
    const previa = i > 0 ? valor(e.series[i - 1]) : null;
    const p = e.prescripcion;
    return {
      peso: previa?.peso.trim() || (p?.peso !== null && p?.peso !== undefined ? texto(p.peso) : ""),
      repeticiones: previa?.repeticiones.trim() || texto(repsObjetivo(p?.repeticiones)),
    };
  };

  /** Marcar o desmarcar una serie. Marcarla sin anotar nada = hizo lo propuesto. */
  const conMarca = (e: EjercicioDeSesion, s: Serie, hecha: boolean): { s: Serie; nuevo: Edicion } => {
    const v = valor(s);
    const propuesta = sugerencia(e, s);
    const repeticiones = hecha && v.repeticiones.trim() === "" ? propuesta.repeticiones : v.repeticiones;
    const peso = hecha && v.peso.trim() === "" ? propuesta.peso : v.peso;
    return { s, nuevo: { ...v, completada: hecha, repeticiones, peso } };
  };
  const marcar = (e: EjercicioDeSesion, s: Serie, hecha: boolean) => guardarLote([conMarca(e, s, hecha)]);

  /** Todo el ejercicio de una vez, en una sola llamada (cada serie toma lo de la anterior). */
  const marcarEjercicio = (e: EjercicioDeSesion, hecha: boolean) => {
    const items: { s: Serie; nuevo: Edicion }[] = [];
    let anterior: Edicion | null = null;
    for (const s of e.series) {
      const v = valor(s);
      if (v.completada === hecha) {
        anterior = v;
        continue;
      }
      const propio = conMarca(e, s, hecha);
      // La serie anterior puede estar en este mismo lote: se encadena lo recién propuesto.
      if (hecha && anterior) {
        if (v.peso.trim() === "" && anterior.peso.trim()) propio.nuevo.peso = anterior.peso;
        if (v.repeticiones.trim() === "" && anterior.repeticiones.trim()) propio.nuevo.repeticiones = anterior.repeticiones;
      }
      items.push(propio);
      anterior = propio.nuevo;
    }
    return guardarLote(items);
  };

  const reintentar = () => {
    const series = ejercicios.flatMap((e) => e.series).filter((s) => fallidas.has(s.id));
    void guardarLote(series.map((s) => ({ s, nuevo: valor(s) })));
  };

  /** Agregar, quitar o reabrir: si no hay red, se avisa en vez de quedarse esperando. */
  const accion = (llamar: () => Promise<{ error?: string }>) =>
    iniciar(async () => {
      try {
        setError((await llamar()).error ?? null);
      } catch {
        setError(SIN_RED);
      }
    });

  const total = ejercicios.reduce((t, e) => t + e.series.length, 0);
  const hechas = ejercicios.reduce((t, e) => t + e.series.filter((s) => valor(s).completada).length, 0);
  // La serie que toca ahora: la primera sin marcar, en el orden de la planilla.
  const actual = completada || cerrada ? null : (ejercicios.flatMap((e) => e.series).find((s) => !valor(s).completada)?.id ?? null);

  const estadoGuardado = guardando.size
    ? { texto: "Guardando…", marca: "bg-tenue animate-pulse motion-reduce:animate-none", clase: "text-tenue" }
    : fallidas.size
      ? { texto: `${fallidas.size} sin guardar`, marca: "bg-peligro", clase: "font-semibold text-peligro" }
      : cerrada
        ? null
        : { texto: "Guardado", marca: "bg-exito", clase: "text-tenue" };

  return (
    <div className="space-y-4">
      {/* Marcador pegado arriba (bajo la cabecera del móvil, h-14): en el gimnasio se ve siempre cuánto falta y si todo quedó guardado. */}
      <div className="sticky top-[var(--alto-cabecera)] z-20 -mx-4 border-b border-linea bg-fondo/95 px-4 pt-3 pb-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:px-0">
        {barra && <div className="mb-3 border-b border-linea pb-3">{barra}</div>}
        <div role="status" aria-live="polite" className="flex items-end justify-between gap-3">
          <p className="flex items-baseline gap-2 leading-none">
            <span className="cifra-display text-[2rem]">{hechas}</span>
            <span className="cifra text-sm text-tenue">/ {total}</span>
            <span className="etiqueta">{total === 1 ? "serie" : "series"}</span>
          </p>
          {estadoGuardado && (
            <p className={`flex items-center gap-1.5 font-mono text-xs tracking-[0.04em] uppercase ${estadoGuardado.clase}`}>
              <span aria-hidden className={`size-1.5 rounded-[1px] ${estadoGuardado.marca}`} />
              {estadoGuardado.texto}
            </p>
          )}
        </div>
        {/* Una muesca por serie, agrupadas por ejercicio: la planilla del día, de un vistazo. */}
        {total > 0 && (
          <div aria-hidden className="mt-2.5 flex gap-1.5">
            {ejercicios.map((e) =>
              e.series.length ? (
                <div key={e.id} className="flex flex-1 gap-px" style={{ flexGrow: e.series.length }}>
                  {e.series.map((s) => (
                    <span
                      key={s.id}
                      className={`h-1.5 flex-1 transition-colors duration-200 ease-salida ${
                        valor(s).completada ? "bg-tinta" : s.id === actual ? "bg-acento" : "bg-hueso"
                      }`}
                    />
                  ))}
                </div>
              ) : null,
            )}
          </div>
        )}
      </div>

      {cerrada && (
        <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-4 py-3 text-sm text-grafito">
          Esta sesión está marcada como «{cerrada}», así que no se registra. Si sí entrenó, cambia la cita en el calendario.
        </p>
      )}
      {error && (
        <Aviso>
          <span className="flex flex-wrap items-center justify-between gap-2">
            {error}
            {fallidas.size > 0 && !guardando.size && (
              <Boton type="button" variante="secundario" className="h-9" onClick={reintentar}>
                <RotateCcw aria-hidden className="size-4" /> Reintentar
              </Boton>
            )}
          </span>
        </Aviso>
      )}

      {/* Una sesión cancelada se ve pero no se edita: el fieldset desactiva todos sus controles. */}
      <fieldset disabled={Boolean(cerrada)} className="min-w-0 space-y-4">
        {ejercicios.length === 0 && (
          <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-4 py-6 text-sm text-tenue">
            Esta sesión no tiene ejercicios. Se creó sin día del plan.
          </p>
        )}

        {ejercicios.map((e, i) => {
          const p = e.prescripcion;
          const detalle = p
            ? [p.peso !== null && `${numero(p.peso)} ${p.unidad}`, p.rir !== null && `RIR ${numero(p.rir)}`, p.descanso !== null && `${p.descanso} s descanso`]
                .filter(Boolean)
                .join(" · ")
            : "";
          const unidad = e.series[0]?.unidad_peso ?? p?.unidad ?? "kg";
          const ultima = e.series.at(-1);
          const completo = e.series.length > 0 && e.series.every((s) => valor(s).completada);
          return (
            <Tarjeta key={e.id} className="overflow-hidden">
              <section aria-labelledby={`ej-${e.id}`}>
                <div className="flex items-start justify-between gap-3 border-b border-linea px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="etiqueta flex items-center gap-2">
                      <span className="cifra">{dosCifras(i + 1)}</span>
                      {/* Todas sus series hechas: el ejercicio queda sellado en la lista. */}
                      <AnimatePresence initial={false}>
                        {completo && (
                          <m.span
                            initial={quieto ? { opacity: 0 } : { opacity: 0, scale: 1.4 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, transition: { duration: 0.12 } }}
                            transition={{ duration: 0.2, ease: CURVA_SALIDA }}
                            className="inline-flex h-[1.125rem] items-center gap-1 rounded-[var(--radius-chip)] bg-tinta px-1.5 text-sobre-tinta"
                          >
                            <Check aria-hidden className="size-3" strokeWidth={3} />
                            Hecho
                          </m.span>
                        )}
                      </AnimatePresence>
                    </p>
                    <h2 id={`ej-${e.id}`} className="titulo-display mt-1.5 text-[1.625rem] leading-none">
                      {e.nombre}
                    </h2>
                    {detalle && <p className="cifra mt-1.5 text-xs text-grafito">{detalle}</p>}
                    {e.cambiadoDe && <p className="mt-1.5 text-xs text-grafito">El alumno lo cambió: en el plan era {e.cambiadoDe}.</p>}
                    {avisos[e.id]}
                  </div>
                  {p && (
                    <p className="cifra shrink-0 rounded-[var(--radius-chip)] bg-hueso px-2 py-1 text-xs text-grafito">
                      <span className="sr-only">Objetivo: </span>
                      {p.series ?? "—"} × {p.repeticiones ?? "—"}
                    </p>
                  )}
                </div>
                {e.ultimaVez && (
                  <p className="flex items-baseline gap-2 border-b border-linea bg-hueso/30 px-4 py-2 sm:px-5">
                    <span className="etiqueta shrink-0">Última vez</span>
                    <span className="cifra min-w-0 truncate text-xs text-grafito">{resumenSeries(e.ultimaVez.series)}</span>
                  </p>
                )}

                <div className={`etiqueta ${COLUMNAS} px-4 pt-2.5 pb-1.5 sm:px-5`} aria-hidden>
                  <span>Serie</span>
                  <span className="text-center">{unidad}</span>
                  <span className="text-center">Reps</span>
                  <span className="text-right">Hecha</span>
                </div>
                <ol className="divide-y divide-linea border-t border-linea">
                  {/* Las series nuevas se abren paso y las quitadas se cierran (acción ocasional, corta). */}
                  <AnimatePresence initial={false}>
                    {e.series.map((s) => {
                      const v = valor(s);
                      const id = (campo: string) => `${s.id}-${campo}`;
                      const propuesta = sugerencia(e, s);
                      const ahora = s.id === actual;
                      return (
                        <m.li
                          key={s.id}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={quieto ? { duration: 0 } : { duration: 0.2, ease: CURVA_SALIDA }}
                          className="overflow-hidden"
                        >
                          <div className={`${COLUMNAS} items-center px-4 py-2 sm:px-5 ${ahora ? "muesca bg-hueso/60" : ""}`}>
                            <span className={`cifra text-sm ${ahora ? "font-semibold text-acento" : v.completada ? "text-tinta" : "text-tenue"}`}>
                              {dosCifras(s.numero_serie)}
                              {ahora && <span className="sr-only"> (la que toca)</span>}
                            </span>
                            <label className="sr-only" htmlFor={id("peso")}>
                              Peso de la serie {s.numero_serie} en {unidad}
                            </label>
                            <input
                              id={id("peso")}
                              inputMode="decimal"
                              enterKeyHint="next"
                              autoComplete="off"
                              value={v.peso}
                              placeholder={propuesta.peso || "—"}
                              onFocus={(ev) => ev.target.select()}
                              onChange={(ev) => setEdiciones((ed) => ({ ...ed, [s.id]: { ...v, peso: ev.target.value } }))}
                              onBlur={(ev) => ev.target.value !== guardado(s).peso && guardar(s, { peso: ev.target.value })}
                              className={claseCifra}
                            />
                            <label className="sr-only" htmlFor={id("reps")}>
                              Repeticiones de la serie {s.numero_serie}
                            </label>
                            <input
                              id={id("reps")}
                              inputMode="numeric"
                              enterKeyHint="done"
                              autoComplete="off"
                              value={v.repeticiones}
                              placeholder={propuesta.repeticiones || p?.repeticiones || "—"}
                              onFocus={(ev) => ev.target.select()}
                              onChange={(ev) => setEdiciones((ed) => ({ ...ed, [s.id]: { ...v, repeticiones: ev.target.value } }))}
                              onBlur={(ev) => ev.target.value !== guardado(s).repeticiones && guardar(s, { repeticiones: ev.target.value })}
                              className={claseCifra}
                            />
                            <MarcaHecha
                              hecha={v.completada}
                              quieto={quieto}
                              aria-label={`Serie ${s.numero_serie} hecha${fallidas.has(s.id) ? " (sin guardar)" : ""}`}
                              fallida={fallidas.has(s.id)}
                              onClick={() => void marcar(e, s, !v.completada)}
                            />
                          </div>
                        </m.li>
                      );
                    })}
                  </AnimatePresence>
                </ol>
                <div className="flex flex-wrap gap-0.5 border-t border-linea px-1 py-1.5 sm:gap-1 sm:px-3">
                  {e.series.length > 1 && (
                    <Boton type="button" variante="fantasma" className={`h-11 px-2.5 sm:px-3 ${completo ? "text-tenue" : ""}`} onClick={() => void marcarEjercicio(e, !completo)}
                      aria-label={completo ? "Desmarcar todas las series" : "Marcar todas las series"}
                    >
                      <CheckCheck aria-hidden className="size-4" /> {completo ? "Desmarcar" : "Marcar"}
                      <span className="-ml-1 hidden sm:inline">todas</span>
                    </Boton>
                  )}
                  <Boton type="button" variante="fantasma" className="h-11 px-2.5 sm:px-3" disabled={pendiente} onClick={() => accion(() => agregarSerie(sesionId, e.id))}>
                    <Plus aria-hidden className="size-4" /> Serie
                  </Boton>
                  {ultima && !valor(ultima).completada && (
                    <Boton
                      type="button"
                      variante="fantasma"
                      className="ml-auto h-11 px-2.5 text-tenue sm:px-3"
                      disabled={pendiente}
                      onClick={() => accion(() => quitarSerie(ultima.id))}
                      aria-label="Quitar la última serie"
                    >
                      <Minus aria-hidden className="size-4" /> Quitar<span className="hidden sm:inline"> la última</span>
                    </Boton>
                  )}
                </div>
              </section>
            </Tarjeta>
          );
        })}
      </fieldset>

      {!cerrada && (
        <AnimatePresence mode="wait" initial={false}>
          {completada ? (
            <m.div key="completada" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: CURVA_SALIDA }}>
              <Tarjeta className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-tinta text-sobre-tinta">
                    <Check className="size-5" strokeWidth={2.75} />
                  </span>
                  <div className="min-w-0">
                    <p className="titulo-display text-[1.625rem] leading-none">Sesión completada</p>
                    <p className="mt-1 text-sm text-tenue">
                      {rpe !== null && <span className="cifra text-grafito">RPE {numero(rpe)}/10</span>}
                      {rpe !== null && notas ? " · " : ""}
                      {notas ?? ""}
                    </p>
                  </div>
                </div>
                <Boton type="button" variante="secundario" disabled={pendiente} onClick={() => accion(() => reabrirSesion(sesionId))}>
                  <RotateCcw aria-hidden className="size-4" /> Reabrir
                </Boton>
              </Tarjeta>
            </m.div>
          ) : (
            <m.div key="abierta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: CURVA_SALIDA }}>
              <Tarjeta className="overflow-hidden">
                <form
                  action={async (datos) => {
                    try {
                      const { error: fallo } = await terminarSesion(sesionId, datos);
                      setError(fallo ?? null);
                      // Cerrada la sesión, de vuelta a la lista: ahí queda en "Hechas" y se ve qué sigue.
                      if (!fallo) router.push("/sesiones");
                    } catch {
                      setError(SIN_RED);
                    }
                  }}
                >
                  <div className="border-b border-linea px-4 py-3.5 sm:px-5">
                    <p className="etiqueta">Cierre</p>
                    <h2 className="titulo-display mt-1.5 text-[1.75rem] leading-none">Terminar la sesión</h2>
                  </div>
                  <div className="space-y-5 px-4 py-4 sm:px-5">
                    <EscalaRpe />
                    <AreaTexto etiqueta="Notas" nombre="notas" rows={2} placeholder="Opcional: cómo se sintió, molestias, qué ajustar la próxima vez…" />
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <BotonEnvio textoPendiente="Guardando…" className="w-full sm:w-auto">
                        <Check aria-hidden className="size-4" /> Terminar sesión
                      </BotonEnvio>
                      {hechas < total && (
                        <p className="text-xs text-tenue">
                          Quedan <span className="cifra">{total - hechas}</span> {total - hechas === 1 ? "serie" : "series"} sin marcar; se guardan como no hechas.
                        </p>
                      )}
                    </div>
                  </div>
                </form>
              </Tarjeta>
            </m.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

/**
 * Esfuerzo de la sesión (RPE 1–10) como una regleta de botones: un toque en el gimnasio, sin abrir una lista.
 * Son radios nativos (flechas del teclado, lectores de pantalla) con el mismo nombre de campo que antes.
 */
function EscalaRpe() {
  const opciones = [{ valor: "", texto: "—", nombre: "Sin anotar" }, ...Array.from({ length: 10 }, (_, i) => ({ valor: String(i + 1), texto: String(i + 1), nombre: String(i + 1) }))];
  return (
    <fieldset>
      <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-sm font-medium text-grafito">
        ¿Qué tan dura fue? <span className="etiqueta">RPE de la sesión</span>
      </legend>
      <div className="grid grid-cols-6 gap-1 rounded-[var(--radius-control)] bg-hueso p-0.5 sm:grid-cols-11">
        {opciones.map((o) => (
          <label
            key={o.valor || "nada"}
            className="relative grid h-11 cursor-pointer place-items-center rounded-[calc(var(--radius-control)-2px)] text-grafito transition-[background-color,color,transform] duration-150 ease-salida select-none hover:text-tinta active:scale-[0.94] has-checked:bg-tinta has-checked:text-sobre-tinta has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acento"
          >
            <input type="radio" name="rpe_sesion" value={o.valor} defaultChecked={o.valor === ""} aria-label={o.nombre} className="sr-only" />
            <span aria-hidden className="cifra text-base font-semibold">{o.texto}</span>
          </label>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-tenue">
        <span>1 · muy suave</span>
        <span>10 · máximo</span>
      </p>
    </fieldset>
  );
}
