import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarPlus, ClipboardList, Dumbbell, Inbox, UserPlus } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import { Encabezado } from "@/components/comunes/encabezado";
import { BarrasSemana } from "@/components/datos/barras-semana";
import { Avatar } from "@/components/ui/avatar";
import { CabeceraTarjeta, EnlaceTarjeta, Lista, Tarjeta } from "@/components/ui/tarjeta";
import { etiquetaDiaLarga } from "@/lib/calendario";
import { ETIQUETA_TIPO_CITA, ETIQUETA_TIPO_OBJETIVO, fechaSinAnio, hora } from "@/lib/formato";
import type { DiaDeSesion } from "@/lib/entrenamiento/planes";
import { FilaCita, type CitaResumen } from "../calendario/fila-cita";

export type CitaHoy = CitaResumen & {
  termina_en: string;
  /** Minutos desde medianoche (hora de Bogotá) de inicio y fin. */
  minutos: number;
  fin: number;
  rutina: DiaDeSesion | null;
  /** Nombre del plan activo del alumno, si tiene. */
  plan: string | null;
  /** Sesión que se entrena en la cita: el enlace lleva a registrarla. */
  sesion_id: string | null;
};

type Momento = "hecha" | "no_asistio" | "sin_marcar" | "en_curso" | "siguiente" | "despues";

/** Dónde está cada cita respecto a la hora actual, combinando reloj y estado. */
function momentoDe(c: CitaHoy, ahora: number, siguienteId?: string): Momento {
  if (c.estado === "completada") return "hecha";
  if (c.estado === "no_asistio") return "no_asistio";
  if (c.fin <= ahora) return "sin_marcar";
  if (c.minutos <= ahora) return "en_curso";
  return c.id === siguienteId ? "siguiente" : "despues";
}

const ETIQUETA_MOMENTO: Partial<Record<Momento, string>> = {
  hecha: "Hecha",
  no_asistio: "No asistió",
  sin_marcar: "Sin marcar",
  en_curso: "En curso",
  siguiente: "Siguiente",
};

/**
 * Marca de la línea de tiempo, cuadrada como las marcas de la planilla:
 * llena = pasó, hueca = por venir, naranja = ahora (lo único en naranja del panel, junto al botón principal).
 */
function MarcaMomento({ momento }: { momento: Momento }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="relative z-10 size-4 overflow-visible">
      {momento === "hecha" && (
        <>
          <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" className="fill-white/85" />
          <path d="M4.8 8.2 7 10.3l4.2-4.5" className="fill-none stroke-panel [stroke-linecap:square] [stroke-width:2]" />
        </>
      )}
      {momento === "no_asistio" && (
        <>
          <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" className="fill-white/20" />
          <path d="m5.5 5.5 5 5m0-5-5 5" className="stroke-white/70 [stroke-linecap:square] [stroke-width:1.8]" />
        </>
      )}
      {momento === "sin_marcar" && (
        <rect x="2" y="2" width="12" height="12" rx="1.5" className="fill-panel stroke-white/55 [stroke-dasharray:2.5_2] [stroke-width:1.5]" />
      )}
      {momento === "en_curso" && (
        <>
          <rect x="0.5" y="0.5" width="15" height="15" rx="2" className="fill-acento/25" />
          <rect x="3" y="3" width="10" height="10" rx="1" className="fill-acento" />
        </>
      )}
      {(momento === "siguiente" || momento === "despues") && (
        <rect
          x="2.5"
          y="2.5"
          width="11"
          height="11"
          rx="1.5"
          className={`fill-panel [stroke-width:2] ${momento === "siguiente" ? "stroke-white" : "stroke-white/35"}`}
        />
      )}
    </svg>
  );
}

/** Tramo de la cinta del día (una por cita): de un vistazo, cuánto pasó y qué falta. */
const TRAMO: Record<Momento, string> = {
  hecha: "bg-white/85",
  no_asistio: "bg-white/25",
  sin_marcar: "border border-dashed border-white/55",
  en_curso: "bg-acento",
  siguiente: "border border-white/80",
  despues: "border border-white/25",
};

const reloj = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

/** El panel de inicio como planilla del día; solo presenta, los datos llegan de page.tsx. */
export function VistaPanel({
  hoy,
  titulo,
  deHoy,
  ahora,
  siguienteId,
  nombre,
  semana,
  proximas,
  recientes,
  activos,
  inactivos,
  porAtender,
  solicitudes,
  solicitudesNuevas,
  paginaActiva,
}: {
  hoy: string;
  titulo: string;
  deHoy: CitaHoy[];
  /** Minuto actual del día (Bogotá). */
  ahora: number;
  siguienteId?: string;
  nombre: Map<string, string>;
  semana: { fecha: string; etiqueta: string; valor: number }[];
  proximas: CitaResumen[];
  recientes: { id: string; nombres: string; apellidos: string; creado_en: string }[];
  activos: number;
  inactivos: number;
  porAtender: number;
  /** Las solicitudes nuevas más recientes de la página pública (hasta 4) y cuántas hay en total. */
  solicitudes: { id: string; tipo: string; nombres: string; apellidos: string; objetivo: string | null; creado_en: string }[];
  solicitudesNuevas: number;
  paginaActiva: boolean;
}) {
  const totalSemana = semana.reduce((s, d) => s + d.valor, 0);
  const momentos = deHoy.map((c) => momentoDe(c, ahora, siguienteId));
  const pasadas = momentos.filter((m) => m === "hecha" || m === "no_asistio" || m === "sin_marcar").length;
  const sinMarcar = momentos.filter((m) => m === "sin_marcar").length;
  // Dónde va el renglón de "ahora": entre la última que pasó y la primera por venir (si ninguna está en curso).
  const primeraPorVenir = momentos.findIndex((m) => m === "siguiente" || m === "despues");
  const indiceAhora = !momentos.includes("en_curso") && primeraPorVenir > 0 && primeraPorVenir < 7 ? primeraPorVenir : -1;
  return (
    <>
      <Encabezado
        miga={etiquetaDiaLarga(hoy)}
        titulo={titulo}
        acciones={
          <>
            <EnlaceBoton href="/sesiones" variante="secundario">
              <ClipboardList aria-hidden className="size-4" /> Registrar sesión
            </EnlaceBoton>
            <EnlaceBoton href="/calendario?nueva=1">
              <CalendarPlus aria-hidden className="size-4" /> Nueva cita
            </EnlaceBoton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {/* Hoy: la celda protagonista, siempre oscura. */}
        <section
          aria-labelledby="titulo-hoy"
          className="col-span-2 flex flex-col overflow-hidden rounded-[var(--radius-tarjeta)] bg-panel text-white lg:row-span-2"
        >
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <div>
              <h2 id="titulo-hoy" className="etiqueta text-white/55">Agenda de hoy</h2>
              <p className="mt-2 flex items-baseline gap-2 leading-none">
                <span className="cifra-display text-[4rem]">{deHoy.length}</span>
                <span className="font-mono text-xs text-white/55">{deHoy.length === 1 ? "cita" : "citas"}</span>
              </p>
            </div>
            <p className="text-right leading-none">
              <span className="etiqueta block text-white/55">Ahora</span>
              <span className="cifra mt-2 block text-lg text-white">{reloj(ahora)}</span>
            </p>
          </div>

          {deHoy.length > 0 && (
            <div className="mt-4 px-5">
              {/* Cinta del día: un tramo por cita, en orden. */}
              <div aria-hidden className="flex gap-1">
                {momentos.slice(0, 24).map((m, i) => (
                  <span key={deHoy[i].id} className={`h-2 max-w-10 flex-1 rounded-[1px] ${TRAMO[m]}`} />
                ))}
              </div>
              <p className="mt-2.5 text-xs text-white/60">
                <span className="cifra text-white">{pasadas}</span> de <span className="cifra text-white">{deHoy.length}</span> ya{" "}
                {pasadas === 1 ? "pasó" : "pasaron"}
                {sinMarcar > 0 && (
                  <>
                    {" · "}
                    <Link href="/calendario" className="font-medium text-white underline underline-offset-2 hover:no-underline">
                      {sinMarcar} sin marcar
                    </Link>
                  </>
                )}
              </p>
            </div>
          )}

          {deHoy.length ? (
            <ol className="relative mt-4 flex-1 border-t border-white/10 py-1">
              {/* Línea de tiempo vertical que une las marcas. */}
              <span aria-hidden className="absolute top-0 bottom-0 left-[calc(1.25rem+0.75rem-0.5px)] w-px bg-white/15" />
              {deHoy.slice(0, 7).map((c, i) => {
                const momento = momentos[i];
                const paso = momento === "hecha" || momento === "no_asistio" || momento === "sin_marcar";
                const etiqueta = ETIQUETA_MOMENTO[momento];
                const que = c.rutina
                  ? `${c.rutina.dia} · ${c.rutina.plan}`
                  : c.tipo === "entrenamiento"
                    ? c.plan
                      ? `Entrenamiento · ${c.plan} (día sin elegir)`
                      : "Entrenamiento · sin plan asignado"
                    : (ETIQUETA_TIPO_CITA[c.tipo] ?? c.tipo);
                return (
                  <Fragment key={c.id}>
                    {i === indiceAhora && (
                      // El renglón de "ahora" entre lo que pasó y lo que viene, cuando no hay ninguna en curso.
                      <li aria-hidden className="relative flex items-center gap-3 py-1 pr-5 pl-[1.75rem]">
                        <span className="relative z-10 size-2 bg-acento" />
                        <span className="h-px flex-1 bg-acento/70" />
                        <span className="cifra text-[0.6875rem] font-semibold text-acento">{reloj(ahora)}</span>
                      </li>
                    )}
                    <li>
                      <Link
                        // Con sesión del plan: directo a registrarla. Si no, a la ficha del alumno.
                        href={c.sesion_id && c.rutina ? `/sesiones/${c.sesion_id}` : `/alumnos/${c.alumno_id}`}
                        className={`grid grid-cols-[1.5rem_5.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-2.5 transition-colors duration-150 hover:bg-white/[0.05] ${
                          momento === "en_curso" ? "muesca bg-white/[0.07]" : ""
                        }`}
                      >
                        <span className="grid place-items-center">
                          <MarcaMomento momento={momento} />
                        </span>
                        <span
                          className={`cifra text-[0.8125rem] leading-tight whitespace-nowrap ${
                            paso ? "text-white/40" : momento === "en_curso" || momento === "siguiente" ? "font-semibold text-white" : "text-white/75"
                          }`}
                        >
                          {hora(c.inicia_en)}
                          <span className="block text-[0.6875rem] font-normal text-white/35">{hora(c.termina_en)}</span>
                        </span>
                        <span className="min-w-0">
                          <span
                            className={`block truncate text-sm ${
                              momento === "no_asistio" ? "text-white/45 line-through" : paso ? "text-white/60" : "font-semibold"
                            }`}
                          >
                            {nombre.get(c.alumno_id) ?? "Alumno"}
                          </span>
                          <span className={`block truncate text-xs ${paso ? "text-white/35" : "text-white/60"}`}>
                            {c.rutina && <Dumbbell aria-hidden className="mr-1 inline size-3 -translate-y-px" />}
                            {que}
                          </span>
                        </span>
                        {etiqueta ? (
                          <span
                            className={`inline-flex h-6 items-center rounded-[var(--radius-chip)] px-1.5 font-mono text-[0.625rem] font-semibold tracking-[0.06em] whitespace-nowrap uppercase ${
                              momento === "en_curso"
                                ? "bg-acento text-sobre-acento"
                                : momento === "siguiente"
                                  ? "ring-1 ring-white/50 ring-inset text-white"
                                  : momento === "sin_marcar"
                                    ? "border border-dashed border-white/45 text-white/80"
                                    : "text-white/45"
                            }`}
                          >
                            {etiqueta}
                          </span>
                        ) : (
                          <span />
                        )}
                      </Link>
                    </li>
                  </Fragment>
                );
              })}
              {deHoy.length > 7 && (
                <li className="py-2.5 pr-5 pl-[3.75rem] text-sm text-white/50">
                  y <span className="cifra">{deHoy.length - 7}</span> más
                </li>
              )}
            </ol>
          ) : (
            <div className="mt-5 flex-1 border-t border-white/10 px-5 py-6">
              <p className="titulo-display text-[1.75rem] leading-none">Día libre</p>
              <p className="mt-1.5 max-w-xs text-sm text-white/60">Sin citas para hoy. Buen momento para revisar planes o agendar la semana.</p>
            </div>
          )}

          <Link
            href="/calendario"
            className="group flex items-center justify-between border-t border-white/10 px-5 py-3 text-sm font-semibold transition-colors duration-150 hover:bg-white/[0.05]"
          >
            Abrir calendario
            <ArrowRight aria-hidden className="size-4 text-white/60 transition-transform duration-150 ease-salida group-hover:translate-x-0.5" />
          </Link>
        </section>

        <Indicador
          href="/alumnos"
          etiqueta="Alumnos"
          valor={activos}
          unidad={activos === 1 ? "activo" : "activos"}
          detalle={inactivos ? `${inactivos} en pausa` : "Ninguno en pausa"}
        />
        <Indicador
          href="/calendario"
          etiqueta="Citas"
          valor={porAtender}
          unidad={porAtender === 1 ? "cita" : "citas"}
          detalle="Por atender en los próximos 8 días"
        />

        <Tarjeta className="col-span-2 flex flex-col">
          <section aria-labelledby="titulo-semana" className="flex flex-1 flex-col">
            <CabeceraTarjeta
              id="titulo-semana"
              titulo="Citas esta semana"
              accion={
                <span className="text-xs text-tenue">
                  <span className="cifra text-grafito">{totalSemana}</span> en total
                </span>
              }
            />
            <div className="flex-1 px-5 pt-4 pb-4">
              <BarrasSemana datos={semana} hoy={hoy} />
            </div>
          </section>
        </Tarjeta>

        <Tarjeta className="col-span-2 overflow-hidden">
          <section aria-labelledby="titulo-proximos">
            <CabeceraTarjeta id="titulo-proximos" titulo="Próximos días" accion={<EnlaceTarjeta href="/calendario">Semana</EnlaceTarjeta>} />
            {proximas.length ? (
              <Lista ordenada>
                {proximas.slice(0, 5).map((c) => <FilaCita key={c.id} cita={c} alumno={nombre.get(c.alumno_id)} conFecha />)}
              </Lista>
            ) : (
              <p className="px-5 py-6 text-sm text-tenue">Nada agendado en la próxima semana.</p>
            )}
          </section>
        </Tarjeta>

        <Tarjeta className="col-span-2 overflow-hidden">
          <section aria-labelledby="titulo-solicitudes">
            <CabeceraTarjeta
              id="titulo-solicitudes"
              titulo={
                <span className="inline-flex items-center gap-2">
                  Solicitudes
                  {solicitudesNuevas > 0 && (
                    <span className="cifra grid h-5 min-w-5 place-items-center rounded-[var(--radius-chip)] bg-tinta px-1.5 text-[0.6875rem] font-semibold tracking-normal text-sobre-tinta">
                      {solicitudesNuevas}
                    </span>
                  )}
                </span>
              }
              accion={<EnlaceTarjeta href="/alumnos/solicitudes">Todas</EnlaceTarjeta>}
            />
            {solicitudes.length ? (
              <Lista>
                {solicitudes.map((s) => (
                  <li key={s.id}>
                    <Link href="/alumnos/solicitudes" className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-hueso/40">
                      <Avatar id={s.id} nombres={s.nombres} apellidos={s.apellidos} tamano="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {s.nombres} {s.apellidos}
                        </span>
                        <span className="block truncate text-xs text-tenue">
                          {s.tipo === "registro" ? "Quiere entrenar" : "Pregunta"}
                          {s.objetivo ? ` · ${ETIQUETA_TIPO_OBJETIVO[s.objetivo] ?? s.objetivo}` : ""}
                        </span>
                      </span>
                      <span className="cifra shrink-0 text-[0.75rem] text-tenue">{fechaSinAnio(s.creado_en)}</span>
                    </Link>
                  </li>
                ))}
              </Lista>
            ) : (
              <div className="flex items-start gap-3 px-5 py-5 text-sm text-tenue">
                <Inbox aria-hidden className="mt-0.5 size-4 shrink-0" />
                {paginaActiva ? (
                  <p>Sin solicitudes nuevas. Comparte el enlace de tu página pública para recibir más.</p>
                ) : (
                  <p>
                    Activa tu{" "}
                    <Link href="/configuracion/pagina" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
                      página pública
                    </Link>{" "}
                    para que nuevos alumnos te escriban desde un enlace.
                  </p>
                )}
              </div>
            )}
          </section>
        </Tarjeta>

        <Tarjeta className="col-span-2 overflow-hidden sm:col-span-1 lg:col-span-2">
          <section aria-labelledby="titulo-recientes">
            <CabeceraTarjeta id="titulo-recientes" titulo="Nuevos alumnos" accion={<EnlaceTarjeta href="/alumnos">Todos</EnlaceTarjeta>} />
            {recientes.length ? (
              <Lista>
                {recientes.map((a) => (
                  <li key={a.id}>
                    <Link href={`/alumnos/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-hueso/40">
                      <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.nombres} {a.apellidos}</span>
                      <span className="cifra shrink-0 text-[0.75rem] text-tenue">{fechaSinAnio(a.creado_en)}</span>
                    </Link>
                  </li>
                ))}
              </Lista>
            ) : (
              <p className="px-5 py-6 text-sm text-tenue">Cuando registres alumnos aparecerán aquí.</p>
            )}
          </section>
        </Tarjeta>

        {/* Accesos rápidos: banda en superficie interactiva (hueso), sin color. */}
        <nav aria-labelledby="titulo-accesos" className="col-span-2 flex flex-col justify-between gap-4 rounded-[var(--radius-tarjeta)] bg-hueso/70 p-2 ring-1 ring-linea sm:col-span-1 lg:col-span-2">
          <div className="px-3 pt-3">
            <h2 id="titulo-accesos" className="etiqueta">Accesos rápidos</h2>
            <p className="titulo-display mt-2 hidden text-[1.75rem] leading-none sm:block">¿Qué hacemos ahora?</p>
          </div>
          <div className="divide-y divide-linea">
          {[
            { href: "/alumnos/nuevo", texto: "Nuevo alumno", icono: UserPlus },
            { href: "/calendario", texto: "Agendar cita", icono: CalendarPlus },
            { href: "/ejercicios", texto: "Buscar ejercicio", icono: Dumbbell },
          ].map(({ href, texto, icono: Icono }) => (
            <Link
              key={texto}
              href={href}
              className="group flex items-center gap-3 rounded-[var(--radius-control)] px-2.5 py-2.5 text-sm font-medium text-grafito transition-[color,background-color,transform] duration-150 ease-salida hover:bg-superficie hover:text-tinta active:scale-[0.98]"
            >
              <span className="grid size-8 place-items-center rounded-[var(--radius-control)] bg-superficie text-tinta ring-1 ring-linea">
                <Icono aria-hidden className="size-4" />
              </span>
              <span className="flex-1">{texto}</span>
              <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-salida group-hover:translate-x-0.5" />
            </Link>
          ))}
          </div>
        </nav>
      </div>
    </>
  );
}

function Indicador({
  href,
  etiqueta,
  valor,
  unidad,
  detalle,
}: {
  href: string;
  etiqueta: string;
  valor: number;
  unidad: string;
  detalle: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea transition-[background-color,box-shadow,transform] duration-150 ease-salida hover:bg-hueso/30 hover:ring-linea-fuerte/70 active:scale-[0.985]"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="etiqueta">{etiqueta}</span>
        <ArrowUpRight
          aria-hidden
          className="size-4 text-tenue transition-[color,transform] duration-150 ease-salida group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-tinta"
        />
      </span>
      <span className="mt-auto flex items-baseline gap-2 pt-6 leading-none">
        <span className="cifra-display text-[3.25rem]">{valor}</span>
        <span className="font-mono text-xs text-tenue">{unidad}</span>
      </span>
      <span className="mt-2.5 text-xs text-tenue">{detalle}</span>
    </Link>
  );
}
