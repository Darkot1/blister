"use client";

import Link from "next/link";
import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { CalendarCheck2, CalendarClock, CalendarX2, ClipboardPen, Plus, RotateCcw } from "lucide-react";
import { Boton, clasesBoton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo, Selector, claseSelector } from "@/components/ui/campo";
import { Aviso } from "@/components/ui/aviso";
import { BuscadorOpciones } from "@/components/ui/buscador-opciones";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { HORA_FIN_DIA, HORA_INICIO_DIA, etiquetaDia, etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { ETIQUETA_ESTADO_CITA, ETIQUETA_TIPO_CITA, hora } from "@/lib/formato";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { DURACIONES_CITA, type EstadoCita } from "@/lib/validaciones/cita-constantes";
import type { DiaDeSesion, PlanActivo } from "@/lib/entrenamiento/planes";
import { cambiarEstadoCita, crearCita, elegirDiaCita, reprogramarCita, resincronizarCita } from "./acciones";
import { ESTADOS_VISIBLES, IconoEstadoCita, InsigniaCita, barraEstadoCita, tonoEstadoCita } from "./estado-cita";

export type CitaVista = {
  id: string;
  alumnoId: string;
  alumno: string;
  tipo: string;
  estado: string;
  notas: string | null;
  iniciaEn: string;
  terminaEn: string;
  /** Día del plan que se entrena en la cita, si se eligió. */
  rutina: DiaDeSesion | null;
  /** Sesión de la cita (para registrar lo que hizo el alumno). */
  sesionId: string | null;
  /** Plan activo del alumno. */
  plan: PlanActivo | null;
  /** Día del plan que se sugiere si la cita aún no tiene uno: las citas de la semana siguen el orden del plan. */
  diaSugeridoId: string | null;
  /** Estado en Google Calendar; null si el entrenador no lo conectó. */
  google: "sincronizada" | "pendiente" | "error" | null;
  googleError: string | null;
};

type AlumnoAgenda = {
  id: string;
  nombre: string;
  plan: PlanActivo | null;
  /** Si tiene correo en su ficha (sin el correo en sí): decide si Google le envía la invitación. */
  tieneCorreo: boolean;
};

/** Qué se hace en la cita: el día del plan si lo hay; si no, el tipo de cita. */
const queSeHace = (c: CitaVista) => c.rutina?.dia ?? ETIQUETA_TIPO_CITA[c.tipo] ?? c.tipo;

type Borrador = { fecha?: string; hora?: string; alumnoId?: string };

const PX_HORA = 56;
const HORAS = Array.from({ length: HORA_FIN_DIA - HORA_INICIO_DIA }, (_, i) => HORA_INICIO_DIA + i);
const MIN_INICIO = HORA_INICIO_DIA * 60;
const MIN_FIN = HORA_FIN_DIA * 60;

const ACCIONES: Record<string, { estado: EstadoCita; texto: string; variante?: "primario" | "secundario" | "peligro" }[]> = {
  programada: [
    { estado: "confirmada", texto: "Confirmar", variante: "primario" },
    { estado: "completada", texto: "Marcar completada" },
    { estado: "no_asistio", texto: "No asistió" },
    { estado: "cancelada", texto: "Cancelar cita", variante: "peligro" },
  ],
  confirmada: [
    { estado: "completada", texto: "Marcar completada", variante: "primario" },
    { estado: "no_asistio", texto: "No asistió" },
    { estado: "cancelada", texto: "Cancelar cita", variante: "peligro" },
  ],
  completada: [{ estado: "programada", texto: "Deshacer" }],
  no_asistio: [{ estado: "programada", texto: "Deshacer" }],
};

/** Minuto actual en Bogotá; null en el servidor para no desajustar la hidratación. */
function useAhora() {
  return useSyncExternalStore(
    (avisar) => {
      const id = setInterval(avisar, 30_000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 60_000),
    () => null,
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "lun 6" → { semana: "lun", numero: "6" }: el rótulo y la cifra de la cabecera de cada día. */
const partesDia = (fecha: string) => {
  const [semana, numero] = etiquetaDia(fecha).split(" ");
  return { semana, numero };
};

/** Minuto actual del día en Bogotá y su fecha; null hasta hidratar. */
function useAhoraLocal() {
  const minuto = useAhora();
  return minuto === null ? null : partesLocales(new Date(minuto * 60_000).toISOString());
}

export function CalendarioSemana({
  dias,
  hoy,
  citas,
  alumnos,
  alumnoInicial,
  abrirNueva = false,
  barra,
  resumen,
  googleConectado = false,
}: {
  googleConectado?: boolean;
  barra?: React.ReactNode;
  /** Bloque bajo la barra (rutinas de la semana). */
  resumen?: React.ReactNode;
  dias: string[];
  hoy: string;
  citas: CitaVista[];
  alumnos: AlumnoAgenda[];
  alumnoInicial?: string;
  abrirNueva?: boolean;
}) {
  const fechaPorDefecto = dias.includes(hoy) ? hoy : dias[0];
  // Desde la ficha del alumno (?alumno=…) el formulario abre con el alumno y la fecha de hoy ya puestos.
  const [borrador, setBorrador] = useState<Borrador | null>(
    alumnoInicial ? { alumnoId: alumnoInicial, fecha: fechaPorDefecto } : abrirNueva ? { fecha: fechaPorDefecto } : null,
  );
  const [idSeleccionada, setIdSeleccionada] = useState<string | null>(null);
  const seleccionada = citas.find((c) => c.id === idSeleccionada) ?? null;

  const porDia = new Map(dias.map((d) => [d, [] as CitaVista[]]));
  for (const c of citas) porDia.get(partesLocales(c.iniciaEn).fecha)?.push(c);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {barra}
        <Boton onClick={() => setBorrador({ fecha: fechaPorDefecto })}>
          <Plus aria-hidden className="size-4" /> Nueva cita
        </Boton>
      </div>

      {resumen}

      <RejillaSemana dias={dias} hoy={hoy} porDia={porDia} alElegirHueco={setBorrador} alElegirCita={setIdSeleccionada} />
      <AgendaMovil dias={dias} hoy={hoy} porDia={porDia} alElegirCita={setIdSeleccionada} />

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p id="leyenda-agenda" className="etiqueta">Leyenda</p>
        <ul aria-labelledby="leyenda-agenda" className="flex flex-wrap gap-1.5 text-sm">
          {ESTADOS_VISIBLES.map((estado) => (
            <li key={estado}><InsigniaCita estado={estado} /></li>
          ))}
        </ul>
      </div>

      <Dialogo abierto={borrador !== null} alCerrar={() => setBorrador(null)} titulo="Nueva cita">
        {borrador && (
          <FormularioCita
            key={JSON.stringify(borrador)}
            borrador={borrador}
            alumnos={alumnos}
            googleConectado={googleConectado}
            alGuardar={() => setBorrador(null)}
          />
        )}
      </Dialogo>

      <Dialogo
        abierto={seleccionada !== null}
        alCerrar={() => setIdSeleccionada(null)}
        titulo={seleccionada?.alumno ?? ""}
      >
        {seleccionada && <DetalleCita key={seleccionada.id} cita={seleccionada} alTerminar={() => setIdSeleccionada(null)} />}
      </Dialogo>
    </>
  );
}

function RejillaSemana({
  dias,
  hoy,
  porDia,
  alElegirHueco,
  alElegirCita,
}: {
  dias: string[];
  hoy: string;
  porDia: Map<string, CitaVista[]>;
  alElegirHueco: (b: Borrador) => void;
  alElegirCita: (id: string) => void;
}) {
  const ahora = useAhoraLocal();

  return (
    <div className="hidden overflow-x-auto rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea md:block">
      <div className="grid min-w-[46rem] grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
        {/* Encabezado de días: rótulo mono y la cifra del día; hoy, en tinta con la cinta naranja debajo. */}
        <div className="border-b border-linea" />
        {dias.map((d) => {
          const { semana, numero } = partesDia(d);
          const esHoy = d === hoy;
          return (
            <div
              key={d}
              aria-current={esHoy ? "date" : undefined}
              className={`relative flex items-baseline justify-center gap-1.5 border-b border-l border-linea px-2 pt-3 pb-2.5 ${esHoy ? "bg-hueso/40" : ""}`}
            >
              <span className={`etiqueta ${esHoy ? "text-tinta" : ""}`}>{semana}</span>
              <span className={`cifra-display text-[1.625rem] ${esHoy ? "text-tinta" : "text-grafito"}`}>{numero}</span>
              {esHoy && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] bg-acento" />}
            </div>
          );
        })}

        {/* Horas */}
        <div className="relative" style={{ height: HORAS.length * PX_HORA }}>
          {HORAS.map((h, i) => (
            <span key={h} className="cifra absolute right-2 -translate-y-1/2 text-[0.7rem] text-tenue" style={{ top: i * PX_HORA }}>
              {i === 0 ? "" : `${pad(h)}:00`}
            </span>
          ))}
        </div>

        {dias.map((d) => (
          <div key={d} className={`relative border-l border-linea ${d === hoy ? "bg-hueso/40" : ""}`}>
            {/* Clic en un hueco: crea una cita en esa media hora. El teclado usa el botón "Nueva cita". */}
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="absolute inset-0 cursor-cell"
              onClick={(e) => {
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const minutos = MIN_INICIO + Math.floor(y / (PX_HORA / 2)) * 30;
                alElegirHueco({ fecha: d, hora: `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}` });
              }}
            />
            {HORAS.slice(1).map((h, i) => (
              <div key={h} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-linea/70"
                style={{ top: (i + 1) * PX_HORA }} />
            ))}

            {ahora && ahora.fecha === d && ahora.minutos >= MIN_INICIO && ahora.minutos < MIN_FIN && (
              // Por encima de las citas (z-30 > z-20) y sin capturar clics: se ve aunque cruce una cita.
              <div aria-hidden className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-acento shadow-[0_0_0_1px_var(--superficie)]"
                style={{ top: ((ahora.minutos - MIN_INICIO) / 60) * PX_HORA }}>
                <span className="absolute -top-[5px] -left-px size-2 bg-acento" />
                <span className="cifra absolute -top-2.5 right-1 rounded-[var(--radius-chip)] bg-acento px-1 text-[0.625rem] leading-4 font-semibold text-sobre-acento">
                  {pad(Math.floor(ahora.minutos / 60))}:{pad(ahora.minutos % 60)}
                </span>
              </div>
            )}

            {porDia.get(d)?.map((c) => {
              // Una cita fuera del horario visible se pega al borde en lugar de desaparecer.
              const inicio = Math.min(Math.max(partesLocales(c.iniciaEn).minutos, MIN_INICIO), MIN_FIN - 30);
              const finReal = partesLocales(c.terminaEn);
              const fin = finReal.fecha !== d ? MIN_FIN : Math.min(Math.max(finReal.minutos, inicio + 30), MIN_FIN);
              const alto = Math.max(((fin - inicio) / 60) * PX_HORA - 2, 22);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => alElegirCita(c.id)}
                  // El estado solo se ve por color e icono, y la hora no cabe en citas cortas: se dicen completos.
                  aria-label={`${c.alumno}, ${etiquetaDiaLarga(d)} ${hora(c.iniciaEn)}, ${queSeHace(c)}, ${ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}`}
                  title={`${hora(c.iniciaEn)} · ${c.alumno} · ${ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}`}
                  className={`absolute inset-x-1 z-20 overflow-hidden rounded-[var(--radius-chip)] px-2 py-1 text-left text-xs leading-tight transition-[box-shadow] duration-150 hover:ring-1 hover:ring-tinta/50 ${tonoEstadoCita(c.estado)}`}
                  style={{ top: ((inicio - MIN_INICIO) / 60) * PX_HORA + 1, height: alto }}
                >
                  <span className="flex items-center gap-1 truncate font-semibold">
                    <IconoEstadoCita estado={c.estado} className="size-3 shrink-0" />
                    <span className="truncate">{c.alumno}</span>
                  </span>
                  {alto > 36 && (
                    <span className="block truncate opacity-80">
                      <span className="cifra">{hora(c.iniciaEn)}</span> · {queSeHace(c)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function AgendaMovil({
  dias,
  hoy,
  porDia,
  alElegirCita,
}: {
  dias: string[];
  hoy: string;
  porDia: Map<string, CitaVista[]>;
  alElegirCita: (id: string) => void;
}) {
  const ahora = useAhoraLocal();
  return (
    <ol className="space-y-5 md:hidden">
      {dias.map((d) => {
        const lista = porDia.get(d) ?? [];
        const esHoy = d === hoy;
        const { semana, numero } = partesDia(d);
        return (
          <li key={d} aria-current={esHoy ? "date" : undefined}>
            {/* Cabecera del día como renglón de planilla: cifra del día, rótulo y regla. */}
            <h3 className="mb-2 flex items-baseline gap-2 border-b border-linea pb-1.5">
              <span className={`cifra-display text-[1.75rem] ${esHoy ? "text-tinta" : "text-grafito"}`}>{numero}</span>
              <span className={`etiqueta ${esHoy ? "text-tinta" : ""}`}>{semana}</span>
              <span className="sr-only">{etiquetaDiaLarga(d)}</span>
              {esHoy && (
                <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[0.6875rem] font-semibold tracking-[0.06em] text-acento uppercase">
                  <span aria-hidden className="size-1.5 bg-acento" />
                  Hoy
                </span>
              )}
              {!lista.length && <span className={`text-sm text-tenue ${esHoy ? "" : "ml-auto"}`}>Sin citas</span>}
            </h3>
            {lista.length > 0 && (
              <ul className="divide-y divide-linea overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
                {lista.map((c) => {
                  const inicio = partesLocales(c.iniciaEn).minutos;
                  const fin = partesLocales(c.terminaEn).minutos;
                  const enCurso = esHoy && ahora?.fecha === d && ahora.minutos >= inicio && ahora.minutos < fin && c.estado !== "no_asistio";
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => alElegirCita(c.id)}
                        className={`flex min-h-14 w-full items-center gap-3 py-2.5 pr-4 pl-3 text-left transition-colors duration-150 hover:bg-hueso/40 ${enCurso ? "bg-hueso/60" : ""}`}
                      >
                        <span aria-hidden className={`h-9 w-[3px] shrink-0 rounded-[1px] ${enCurso ? "bg-acento" : barraEstadoCita(c.estado)}`} />
                        <span className="w-[5.5rem] shrink-0">
                          <span className="cifra block text-[0.8125rem] whitespace-nowrap text-tinta">{hora(c.iniciaEn)}</span>
                          <span className="cifra block text-[0.6875rem] whitespace-nowrap text-tenue">{hora(c.terminaEn)}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate ${c.estado === "no_asistio" ? "text-tenue line-through" : "font-semibold"}`}>{c.alumno}</span>
                          <span className="block truncate text-sm text-tenue">
                            {c.rutina ? `${c.rutina.dia} · ${c.rutina.plan}` : ETIQUETA_TIPO_CITA[c.tipo] ?? c.tipo}
                          </span>
                        </span>
                        {enCurso ? (
                          <span className="shrink-0 font-mono text-[0.625rem] font-semibold tracking-[0.06em] text-acento uppercase">Ahora</span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-tenue">
                            <IconoEstadoCita estado={c.estado} className="size-4" />
                            <span className="sr-only">{ETIQUETA_ESTADO_CITA[c.estado] ?? c.estado}</span>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function FormularioCita({
  borrador,
  alumnos,
  googleConectado,
  alGuardar,
}: {
  borrador: Borrador;
  alumnos: AlumnoAgenda[];
  googleConectado: boolean;
  alGuardar: () => void;
}) {
  const [alumnoId, setAlumnoId] = useState(borrador.alumnoId ?? "");
  const [tipo, setTipo] = useState("entrenamiento");
  const alumno = alumnos.find((a) => a.id === alumnoId);
  const plan = alumno?.plan ?? null;
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await crearCita(previo, datos);
    if (resultado.ok) alGuardar();
    return resultado;
  }, {});
  const v = estado.valores;

  if (!alumnos.length) {
    return (
      <p className="text-tenue">
        Necesitas al menos un alumno activo para agendar.{" "}
        <Link href="/alumnos/nuevo" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">Registrar alumno</Link>
      </p>
    );
  }

  return (
    <form action={enviar} className="space-y-4" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <BuscadorOpciones
        etiqueta="Alumno"
        nombre="alumno_id"
        required
        valor={alumnoId}
        alCambiar={setAlumnoId}
        marcador="Busca por nombre"
        vacio="Ningún alumno activo con ese nombre."
        errores={estado.errores?.alumno_id}
        opciones={alumnos.map((a) => ({ valor: a.id, texto: a.nombre, detalle: a.plan ? `Rutina: ${a.plan.nombre}` : undefined }))}
      />
      {alumno && <AvisoGoogle alumno={alumno} conectado={googleConectado} />}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha" nombre="fecha" type="date" required
          defaultValue={v?.fecha ?? borrador.fecha} errores={estado.errores?.fecha} />
        <Campo etiqueta="Hora" nombre="hora" type="time" step={900} required
          defaultValue={v?.hora ?? borrador.hora ?? "07:00"} errores={estado.errores?.hora} />
        <Selector etiqueta="Duración" nombre="duracion" defaultValue={v?.duracion ?? "60"}
          opciones={DURACIONES_CITA.map((m) => ({ valor: String(m), texto: m < 60 || m % 60 ? `${m} min` : `${m / 60} h` }))} />
        <Selector etiqueta="Tipo" nombre="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}
          opciones={Object.entries(ETIQUETA_TIPO_CITA).map(([valor, texto]) => ({ valor, texto }))} />
      </div>
      {tipo === "entrenamiento" && alumnoId && (
        plan && plan.dias.length ? (
          <Selector
            key={plan.id}
            etiqueta={`Qué entrena · ${plan.nombre}`}
            nombre="plan_dia_id"
            defaultValue={v?.plan_dia_id ?? plan.siguienteDiaId ?? ""}
            ayuda="Te proponemos el día que sigue en su plan."
            opciones={[
              ...plan.dias.map((d) => ({
                valor: d.id,
                texto: `Día ${d.orden} · ${d.nombre}${d.id === plan.siguienteDiaId ? " (le toca)" : ""}`,
              })),
              { valor: "", texto: "Sin rutina, solo la cita" },
            ]}
          />
        ) : (
          <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-3 py-2.5 text-sm text-tenue">
            Este alumno no tiene un plan activo.{" "}
            <Link href="/entrenamiento" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
              Asígnale una rutina
            </Link>{" "}
            para saber qué entrena en cada cita.
          </p>
        )
      )}
      <AreaTexto etiqueta="Notas" nombre="notas" rows={2} placeholder="Opcional: lugar, enfoque de la sesión…"
        defaultValue={v?.notas} />
      <div className="flex gap-3 pt-1">
        <BotonEnvio textoPendiente="Guardando…">Agendar</BotonEnvio>
        <Boton type="button" variante="fantasma" onClick={alGuardar}>Cancelar</Boton>
      </div>
    </form>
  );
}

function DetalleCita({ cita, alTerminar }: { cita: CitaVista; alTerminar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const fecha = partesLocales(cita.iniciaEn).fecha;
  const pendienteDeAtender = cita.estado === "programada" || cita.estado === "confirmada";

  const cambiarEstado = (estado: EstadoCita) => {
    setError(null);
    iniciar(async () => {
      const resultado = await cambiarEstadoCita(cita.id, estado);
      setCancelando(false);
      // Si falla, el diálogo sigue abierto con el error: el entrenador no debe creer que se guardó.
      if (resultado.error) setError(resultado.error);
      else alTerminar();
    });
  };

  if (moviendo) return <FormularioReprogramar cita={cita} alCancelar={() => setMoviendo(false)} alGuardar={alTerminar} />;

  return (
    <div className="space-y-5">
      {error && <Aviso>{error}</Aviso>}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-3 rounded-[var(--radius-tarjeta)] bg-hueso/40 p-4 text-sm ring-1 ring-linea">
        <dt className="etiqueta">Cuándo</dt>
        <dd>
          {etiquetaDiaLarga(fecha)}
          <span className="cifra mt-0.5 block text-[0.8125rem] text-grafito">{hora(cita.iniciaEn)} – {hora(cita.terminaEn)}</span>
        </dd>
        <dt className="etiqueta">Tipo</dt>
        <dd>{ETIQUETA_TIPO_CITA[cita.tipo] ?? cita.tipo}</dd>
        {cita.tipo === "entrenamiento" && (
          <>
            <dt className="etiqueta">Rutina</dt>
            <dd>
              {cita.rutina ? (
                <Link href={`/entrenamiento/planes/${cita.rutina.planId}`} className="font-medium underline underline-offset-2 hover:no-underline">
                  Día {cita.rutina.orden} · {cita.rutina.dia}
                  <span className="font-normal text-tenue"> ({cita.rutina.plan})</span>
                </Link>
              ) : cita.plan ? (
                <ElegirDia cita={cita} plan={cita.plan} alError={setError} />
              ) : (
                <span className="text-tenue">
                  Sin plan activo ·{" "}
                  <Link href="/entrenamiento" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
                    Asignar rutina
                  </Link>
                </span>
              )}
            </dd>
          </>
        )}
        <dt className="etiqueta">Estado</dt>
        <dd><InsigniaCita estado={cita.estado} /></dd>
        {cita.google && (
          <>
            <dt className="etiqueta">Google</dt>
            <dd>
              <EstadoGoogle cita={cita} alError={setError} />
            </dd>
          </>
        )}
        {cita.notas && (
          <>
            <dt className="etiqueta">Notas</dt>
            <dd className="whitespace-pre-line">{cita.notas}</dd>
          </>
        )}
      </dl>

      <div className="flex flex-wrap gap-2 border-t border-linea pt-5">
        {cita.sesionId && cita.rutina && cita.estado !== "no_asistio" && (
          <Link href={`/sesiones/${cita.sesionId}`} className={clasesBoton(cita.estado === "completada" ? "secundario" : "primario")}>
            <ClipboardPen aria-hidden className="size-4" /> {cita.estado === "completada" ? "Ver sesión" : "Registrar sesión"}
          </Link>
        )}
        {pendienteDeAtender && (
          <Boton variante="secundario" disabled={pendiente} onClick={() => setMoviendo(true)}>
            <CalendarClock aria-hidden className="size-4" /> Reprogramar
          </Boton>
        )}
        {(ACCIONES[cita.estado] ?? []).map((a) => (
          <Boton
            key={a.estado}
            // Un solo botón principal: si hay sesión que registrar, ese es el principal.
            variante={a.variante === "primario" && cita.sesionId && cita.rutina ? "secundario" : (a.variante ?? "secundario")}
            disabled={pendiente}
            // Cancelar pide confirmación en un diálogo propio; el resto se aplica al tocar.
            onClick={() => (a.estado === "cancelada" ? setCancelando(true) : cambiarEstado(a.estado))}
          >
            {a.texto}
          </Boton>
        ))}
        <Link href={`/alumnos/${cita.alumnoId}`} className="ml-auto self-center text-sm font-medium text-tinta underline underline-offset-2 hover:no-underline">
          Ver alumno
        </Link>
      </div>

      <DialogoConfirmar
        abierto={cancelando}
        titulo="¿Cancelar esta cita?"
        textoConfirmar={<><CalendarX2 aria-hidden className="size-4" /> Cancelar cita</>}
        pendiente={pendiente}
        alConfirmar={() => cambiarEstado("cancelada")}
        alCerrar={() => setCancelando(false)}
      >
        <p>
          <span className="font-medium text-tinta">{cita.alumno}</span> · {etiquetaDiaLarga(fecha)}, {hora(cita.iniciaEn)}.
        </p>
        <p className="mt-2 text-tenue">
          El horario quedará libre
          {cita.sesionId ? " y la sesión preparada para esa cita se marcará como cancelada" : ""}
          {cita.google ? ". Se quitará de Google Calendar y Google le avisará al alumno" : ""}.
        </p>
      </DialogoConfirmar>
    </div>
  );
}

/** Qué pasará en Google Calendar al agendar, en una línea bajo el alumno. */
function AvisoGoogle({ alumno, conectado }: { alumno: AlumnoAgenda; conectado: boolean }) {
  const nombre = alumno.nombre.split(" ")[0];
  if (!conectado) {
    return (
      <p className="-mt-2 flex items-start gap-2 text-xs text-tenue">
        <CalendarX2 aria-hidden className="mt-px size-3.5 shrink-0" />
        <span>
          Para recibir recordatorios,{" "}
          <Link href="/configuracion?seccion=conexiones" className="font-medium text-grafito underline underline-offset-2">
            conecta Google Calendar
          </Link>
          .
        </span>
      </p>
    );
  }
  return (
    <p className={`-mt-2 flex items-start gap-2 text-xs ${alumno.tieneCorreo ? "text-tenue" : "text-aviso"}`}>
      <CalendarCheck2 aria-hidden className="mt-px size-3.5 shrink-0" />
      {alumno.tieneCorreo ? (
        `Se añadirá a tu Google Calendar y ${nombre} recibirá la invitación con sus recordatorios.`
      ) : (
        <span>
          Se añadirá a tu Google Calendar. {nombre} no tiene correo: no le llegará invitación.{" "}
          <Link href={`/alumnos/${alumno.id}/editar`} className="font-medium underline underline-offset-2">
            Agregar correo
          </Link>
        </span>
      )}
    </p>
  );
}

/** Si la cita está en Google Calendar; si falló, el motivo y un botón para reintentar. */
function EstadoGoogle({ cita, alError }: { cita: CitaVista; alError: (e: string | null) => void }) {
  const [pendiente, iniciar] = useTransition();
  if (cita.google === "sincronizada") {
    return (
      <span className="inline-flex items-center gap-1.5">
        <CalendarCheck2 aria-hidden className="size-4 text-exito" /> En tu Google Calendar
      </span>
    );
  }
  if (cita.estado === "cancelada") return <span className="text-tenue">Quitada de Google Calendar</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={cita.google === "error" ? "text-peligro" : "text-tenue"}>
        {cita.google === "error" ? (cita.googleError ?? "No se pudo sincronizar.") : "Aún no está en Google Calendar."}
      </span>
      <Boton
        type="button"
        variante="secundario"
        className="h-9"
        disabled={pendiente}
        onClick={() =>
          iniciar(async () => {
            alError(null);
            const resultado = await resincronizarCita(cita.id);
            if (resultado.error) alError(resultado.error);
          })
        }
      >
        <RotateCcw aria-hidden className="size-3.5" /> {pendiente ? "Sincronizando…" : "Reintentar"}
      </Boton>
    </div>
  );
}

/** Mover la cita a otro día u hora, sin perder su sesión ni su día del plan. */
function FormularioReprogramar({ cita, alCancelar, alGuardar }: { cita: CitaVista; alCancelar: () => void; alGuardar: () => void }) {
  const inicio = partesLocales(cita.iniciaEn);
  const minutos = Math.round((new Date(cita.terminaEn).getTime() - new Date(cita.iniciaEn).getTime()) / 60_000);
  const duracion = (DURACIONES_CITA as readonly number[]).includes(minutos) ? String(minutos) : "60";
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await reprogramarCita(cita.id, previo, datos);
    if (resultado.ok) alGuardar();
    return resultado;
  }, {});
  const v = estado.valores;

  return (
    <form action={enviar} className="space-y-4" noValidate>
      <p className="text-sm text-tenue">
        Ahora: {etiquetaDiaLarga(inicio.fecha)}, <span className="cifra text-grafito">{hora(cita.iniciaEn)}</span>. Elige el nuevo horario.
      </p>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha" nombre="fecha" type="date" required defaultValue={v?.fecha ?? inicio.fecha} errores={estado.errores?.fecha} />
        <Campo
          etiqueta="Hora"
          nombre="hora"
          type="time"
          step={900}
          required
          defaultValue={v?.hora ?? `${pad(Math.floor(inicio.minutos / 60))}:${pad(inicio.minutos % 60)}`}
          errores={estado.errores?.hora}
        />
        <Selector
          etiqueta="Duración"
          nombre="duracion"
          defaultValue={v?.duracion ?? duracion}
          opciones={DURACIONES_CITA.map((m) => ({ valor: String(m), texto: m < 60 || m % 60 ? `${m} min` : `${m / 60} h` }))}
        />
      </div>
      <div className="flex gap-3 pt-1">
        <BotonEnvio textoPendiente="Guardando…">Mover cita</BotonEnvio>
        <Boton type="button" variante="fantasma" onClick={alCancelar}>
          Volver
        </Boton>
      </div>
    </form>
  );
}

/** Para una cita de entrenamiento sin día del plan: elegirlo ahí mismo. */
function ElegirDia({ cita, plan, alError }: { cita: CitaVista; plan: PlanActivo; alError: (e: string | null) => void }) {
  const sugerido = cita.diaSugeridoId ?? plan.siguienteDiaId;
  const [dia, setDia] = useState(sugerido ?? plan.dias[0]?.id ?? "");
  const [pendiente, iniciar] = useTransition();
  if (!plan.dias.length) return <span className="text-tenue">{plan.nombre} no tiene días.</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`dia-${cita.id}`} className="sr-only">
        Día del plan
      </label>
      <select
        id={`dia-${cita.id}`}
        value={dia}
        onChange={(e) => setDia(e.target.value)}
        className={`${claseSelector} min-w-0 flex-1`}
      >
        {plan.dias.map((d) => (
          <option key={d.id} value={d.id}>
            Día {d.orden} · {d.nombre}
            {d.id === sugerido ? " (le toca)" : ""}
          </option>
        ))}
      </select>
      <Boton
        type="button"
        variante="secundario"
        disabled={pendiente || !dia}
        onClick={() =>
          iniciar(async () => {
            alError(null);
            const resultado = await elegirDiaCita(cita.id, dia);
            if (resultado.error) alError(resultado.error);
          })
        }
      >
        {pendiente ? "Guardando…" : "Asignar día"}
      </Boton>
    </div>
  );
}
