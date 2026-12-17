import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, ClipboardList, ListChecks, Search } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { claseControl } from "@/components/ui/campo";
import { EsqueletoLista } from "@/components/ui/esqueleto";
import { POR_PAGINA, Paginacion, conParametros, consultarPagina, leerPagina, paginaPedida } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Tarjeta, Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { planesActivos, type PlanActivo } from "@/lib/entrenamiento/planes";
import {
  alumnosConUltimaSesion,
  contarSesiones,
  contarSesionesAlumno,
  paginaSesiones,
  paginaSesionesAlumno,
  sesionesEnCurso,
  type FilaSesion,
} from "@/lib/entrenamiento/sesiones";
import { etiquetaDiaLarga, hoyLocal, partesLocales, sumarDias } from "@/lib/calendario";
import { hora, numero } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { DiasRutina, EmpezarSiguiente } from "./empezar";

export const metadata: Metadata = { title: "Sesiones" };

/** Pestañas de la vista general: una lista a la vez, para que la página no se sature. */
const VISTAS = [
  { valor: "por-hacer", texto: "Por hacer" },
  { valor: "hechas", texto: "Hechas" },
  { valor: "empezar", texto: "Empezar una" },
] as const;
type Vista = (typeof VISTAS)[number]["valor"];

const FILTROS = [
  { valor: "", texto: "Todas", estados: null },
  { valor: "en_curso", texto: "En curso", estados: ["en_curso"] },
  { valor: "programada", texto: "Por hacer", estados: ["programada"] },
  { valor: "completada", texto: "Hechas", estados: ["completada"] },
] as const;

const ESTADO: Record<string, { texto: string; punto: string }> = {
  programada: { texto: "Por hacer", punto: "ring-1 ring-inset ring-tenue" },
  en_curso: { texto: "En curso", punto: "bg-acento" },
  completada: { texto: "Hecha", punto: "bg-exito" },
  cancelada: { texto: "Cancelada", punto: "bg-tenue/60" },
  omitida: { texto: "No asistió", punto: "bg-aviso" },
};

/** En la búsqueda dentro del historial, cuántas sesiones recientes se revisan como máximo. */
const TOPE_BUSQUEDA = 500;
/** En la búsqueda general, cuántos alumnos coincidentes se consultan como máximo. */
const TOPE_ALUMNOS = 200;

/** Sin tildes ni mayúsculas: "jose" encuentra a "José". */
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Buscador de la página: va en el encabezado para que se vea siempre, en la vista general y en la de un alumno. */
function Buscador({ q, ocultos = {}, marcador }: { q: string; ocultos?: Record<string, string | undefined>; marcador: string }) {
  return (
    <Form action="/sesiones" className="relative w-full sm:w-72" role="search">
      {Object.entries(ocultos).map(([nombre, valor]) => valor && <input key={nombre} type="hidden" name={nombre} value={valor} />)}
      <label>
        <span className="sr-only">{marcador}</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tenue" />
        <input name="q" type="search" defaultValue={q} placeholder={marcador} className={`${claseControl} pl-9`} />
      </label>
    </Form>
  );
}

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export default function PaginaSesiones({ searchParams }: PageProps<"/sesiones">) {
  return (
    <Suspense fallback={<EsqueletoLista filas={8} />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

type Alumno = { id: string; nombres: string; apellidos: string };

async function Contenido({ searchParams }: { searchParams: PageProps<"/sesiones">["searchParams"] }) {
  const parametros = await searchParams;
  const q = typeof parametros.q === "string" ? parametros.q.trim() : "";
  const { supabase } = await obtenerContexto();

  if (esId(parametros.alumno)) {
    const alumnoId = parametros.alumno;
    const [{ data: alumno }, planes] = await Promise.all([
      supabase.from("alumnos").select("id, nombres, apellidos").eq("id", alumnoId).maybeSingle(),
      planesActivos(supabase, [alumnoId]),
    ]);
    if (!alumno) notFound();
    return (
      <HistorialAlumno
        alumno={alumno}
        plan={planes.get(alumno.id) ?? null}
        estado={parametros.estado}
        pagina={parametros.pagina}
        q={q}
      />
    );
  }

  const vista: Vista = VISTAS.find((v) => v.valor === parametros.vista)?.valor ?? "por-hacer";
  const [{ alumnos: todos }, { data: rutinas }, enCursoTodas] = await Promise.all([
    alumnosConUltimaSesion(supabase),
    supabase.from("planes").select("alumno_id, nombre").eq("estado", "activo").limit(1000),
    sesionesEnCurso(supabase),
  ]);
  const rutinaDe = new Map((rutinas ?? []).map((p) => [p.alumno_id, p.nombre]));
  const alumnoDe = new Map(todos.map((a) => [a.id, a]));

  // Buscar por nombre del alumno o de su rutina: las listas se filtran por esos alumnos.
  const coincide = (a: Alumno) => normalizar(`${a.nombres} ${a.apellidos} ${rutinaDe.get(a.id) ?? ""}`).includes(normalizar(q));
  const buscados = q ? todos.filter(coincide).map((a) => a.id).slice(0, TOPE_ALUMNOS) : null;
  const sinCoincidencias = buscados !== null && buscados.length === 0;

  const enCurso = buscados ? enCursoTodas.filter((s) => buscados.includes(s.alumnoId)) : enCursoTodas;
  // Quién puede empezar una sesión ya: alumnos activos con rutina activa, por nombre.
  const conRutina = todos
    .filter((a) => a.estado === "activo" && rutinaDe.has(a.id) && (!q || coincide(a)))
    .sort((a, b) => `${a.nombres} ${a.apellidos}`.localeCompare(`${b.nombres} ${b.apellidos}`, "es"));
  const cuentas = sinCoincidencias ? { porHacer: 0, hechas: 0 } : await contarSesiones(supabase, buscados);
  const cuentaDe: Record<Vista, number> = { "por-hacer": cuentas.porHacer, hechas: cuentas.hechas, empezar: conRutina.length };

  const url = (cambios: { vista?: Vista; pagina?: number }) => {
    const v = cambios.vista ?? vista;
    return conParametros("/sesiones", { vista: v === "por-hacer" ? undefined : v, q, pagina: cambios.pagina ?? 1 });
  };

  const nada = !q && !enCurso.length && !cuentas.porHacer && !cuentas.hechas && !conRutina.length;

  return (
    <div className="mx-auto max-w-3xl">
      <Encabezado
        titulo="Sesiones"
        miga="Entrenamiento"
        descripcion="Qué viene, qué ya se hizo y con quién empezar una ahora."
        acciones={!nada && <Buscador q={q} ocultos={{ vista: vista === "por-hacer" ? undefined : vista }} marcador="Buscar alumno o rutina" />}
      />
      {nada ? (
        <Vacio
          icono={<ClipboardList aria-hidden className="size-5" />}
          titulo="Aún no hay sesiones"
          texto="Asigna una rutina a un alumno para empezar sus sesiones desde aquí, o agenda una cita de entrenamiento en el calendario."
          accion={<EnlaceBoton href="/entrenamiento" variante="secundario">Ir a rutinas</EnlaceBoton>}
        />
      ) : (
        <>
          {q && (
            <p className="mb-4 text-sm text-tenue" role="status">
              Resultados para «{q}» ·{" "}
              {/* Conserva la pestaña y quita la búsqueda. */}
              <Link
                href={conParametros("/sesiones", { vista: vista === "por-hacer" ? undefined : vista })}
                className="font-medium text-tinta underline underline-offset-2 hover:no-underline"
              >
                Quitar búsqueda
              </Link>
            </p>
          )}

          {enCurso.length > 0 && <EntrenandoAhora sesiones={enCurso} alumnoDe={alumnoDe} />}

          <nav aria-label="Qué ver" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto`}>
            {VISTAS.map((v) => (
              <Link
                key={v.valor}
                href={url({ vista: v.valor })}
                scroll={false}
                aria-current={v.valor === vista ? "page" : undefined}
                className={`${claseSegmento(v.valor === vista)} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap`}
              >
                {v.texto}
                <span className="cifra text-xs opacity-70">{cuentaDe[v.valor]}</span>
              </Link>
            ))}
          </nav>

          {vista === "empezar" ? (
            <ListaEmpezar alumnos={conRutina} pagina={parametros.pagina} url={url} q={q} />
          ) : (
            <ListaPorDia
              tipo={vista === "hechas" ? "hechas" : "por_hacer"}
              buscados={buscados}
              sinCoincidencias={sinCoincidencias}
              pagina={parametros.pagina}
              alumnoDe={alumnoDe}
              url={url}
              q={q}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Solo aparece si alguien está entrenando: lo urgente, separado del resto y con su "Continuar". */
function EntrenandoAhora({ sesiones, alumnoDe }: { sesiones: FilaSesion[]; alumnoDe: Map<string, Alumno> }) {
  return (
    <Tarjeta className="muesca mb-6 overflow-hidden">
      <section aria-labelledby="entrenando-ahora">
        <CabeceraTarjeta
          id="entrenando-ahora"
          titulo={
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-1.5 bg-acento" />
              Entrenando ahora
            </span>
          }
        />
        <ul className="divide-y divide-linea">
          {sesiones.map((s) => {
            const a = alumnoDe.get(s.alumnoId);
            return (
              <li key={s.id}>
                <Link href={`/sesiones/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-hueso/40">
                  {a && <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a ? `${a.nombres} ${a.apellidos}` : "Alumno"}</span>
                    <span className="block truncate text-xs text-tenue">{s.dia ?? "Sesión libre"}</span>
                  </span>
                  <span className="inline-flex h-8 items-center rounded-[var(--radius-control)] bg-tinta px-3 text-sm font-semibold text-sobre-tinta">
                    Continuar
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </Tarjeta>
  );
}

/** "Hoy", "Mañana", "Ayer" o la fecha larga. */
function etiquetaFecha(fecha: string, hoy: string) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  if (fecha === sumarDias(hoy, -1)) return "Ayer";
  return etiquetaDiaLarga(fecha);
}

/** Por hacer o hechas, en filas simples agrupadas por día (como la planilla de la semana). Paginada en la base. */
async function ListaPorDia({
  tipo,
  buscados,
  sinCoincidencias,
  pagina: paginaParametro,
  alumnoDe,
  url,
  q,
}: {
  tipo: "por_hacer" | "hechas";
  buscados: string[] | null;
  sinCoincidencias: boolean;
  pagina: string | string[] | undefined;
  alumnoDe: Map<string, Alumno>;
  url: (cambios: { pagina?: number }) => string;
  q: string;
}) {
  const { supabase } = await obtenerContexto();
  const { filas, total, pagina } = sinCoincidencias
    ? { filas: [] as FilaSesion[], total: 0, pagina: 1 }
    : await consultarPagina((desde, hasta) => paginaSesiones(supabase, tipo, buscados, desde, hasta), paginaPedida(paginaParametro));

  if (!filas.length) {
    return (
      <Vacio
        icono={<ClipboardList aria-hidden className="size-5" />}
        titulo={q ? "Nada coincide con la búsqueda" : tipo === "hechas" ? "Aún no hay sesiones hechas" : "Nada por hacer"}
        texto={
          q
            ? "Prueba con otro nombre o con el nombre de la rutina."
            : tipo === "hechas"
              ? "Cuando termines una sesión, aparecerá aquí."
              : "No hay sesiones agendadas. Agenda una en el calendario o empieza una ahora."
        }
        accion={
          !q && tipo === "por_hacer" ? (
            <EnlaceBoton href="/sesiones?vista=empezar" variante="secundario">Empezar una</EnlaceBoton>
          ) : undefined
        }
      />
    );
  }

  const hoy = hoyLocal();
  const porDia = Map.groupBy(filas, (s) => (s.fecha ? partesLocales(s.fecha).fecha : ""));
  return (
    <Tarjeta className="overflow-hidden">
      {[...porDia].map(([fecha, sesiones]) => (
        <section key={fecha || "sin-fecha"} aria-label={fecha ? etiquetaFecha(fecha, hoy) : "Sin fecha"}>
          <p className="etiqueta flex items-center justify-between border-b border-linea bg-hueso/30 px-5 py-2 [section+section_&]:border-t">
            <span>{fecha ? etiquetaFecha(fecha, hoy) : "Sin fecha"}</span>
            <span className="cifra">{sesiones.length}</span>
          </p>
          <ul className="divide-y divide-linea">
            {sesiones.map((s) => {
              const a = alumnoDe.get(s.alumnoId);
              return (
                <li key={s.id}>
                  <Link href={`/sesiones/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-hueso/40">
                    {a && <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{a ? `${a.nombres} ${a.apellidos}` : "Alumno"}</span>
                      <span className="block truncate text-xs text-tenue">
                        {s.dia ?? "Sesión libre"}
                        {s.rpe !== null && <span className="cifra"> · RPE {numero(s.rpe)}</span>}
                      </span>
                    </span>
                    {s.fecha && <span className="cifra shrink-0 text-sm text-grafito">{hora(s.fecha)}</span>}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-tenue" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
    </Tarjeta>
  );
}

/** Alumnos con rutina activa: una fila cada uno, con el día que le toca listo para empezar. */
async function ListaEmpezar({
  alumnos,
  pagina: paginaParametro,
  url,
  q,
}: {
  alumnos: Alumno[];
  pagina: string | string[] | undefined;
  url: (cambios: { pagina?: number }) => string;
  q: string;
}) {
  if (!alumnos.length) {
    return (
      <Vacio
        icono={<ListChecks aria-hidden className="size-5" />}
        titulo={q ? "Nadie coincide con la búsqueda" : "Nadie tiene rutina activa"}
        texto={q ? "Prueba con otro nombre o con el nombre de la rutina." : "Asigna una rutina a un alumno para empezar sesiones sin agendarlas."}
        accion={!q ? <EnlaceBoton href="/entrenamiento" variante="secundario">Ir a rutinas</EnlaceBoton> : undefined}
      />
    );
  }
  const pagina = leerPagina(paginaParametro, alumnos.length, POR_PAGINA);
  const enPagina = alumnos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const { supabase } = await obtenerContexto();
  const planes = await planesActivos(supabase, enPagina.map((a) => a.id));
  return (
    <Tarjeta className="overflow-visible">
      <p className="border-b border-linea px-5 py-2.5 text-xs text-tenue">
        Empieza ahora, sin agendar. Va propuesto el día que le toca; la flecha abre los demás.
      </p>
      <ul className="divide-y divide-linea">
        {enPagina.map((a) => {
          const plan = planes.get(a.id);
          const nombre = `${a.nombres} ${a.apellidos}`;
          return (
            <li key={a.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />
              <span className="min-w-0 flex-1">
                <Link href={`/sesiones?alumno=${a.id}`} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                  {nombre}
                </Link>
                <span className="block truncate text-xs text-tenue">{plan?.nombre ?? "Sin rutina activa"}</span>
              </span>
              {plan?.dias.length ? (
                <EmpezarSiguiente dias={plan.dias} siguienteId={plan.siguienteDiaId} alumno={nombre} />
              ) : (
                plan && (
                  <Link href={`/entrenamiento/planes/${plan.id}`} className="shrink-0 text-sm font-medium underline underline-offset-2 hover:no-underline">
                    Rutina sin días
                  </Link>
                )
              )}
            </li>
          );
        })}
      </ul>
      <Paginacion pagina={pagina} total={alumnos.length} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
    </Tarjeta>
  );
}

/** Días de la rutina activa, listos para empezar; sin rutina, cómo conseguir una. */
function Rutina({ alumnoId, plan }: { alumnoId: string; plan: PlanActivo | null }) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <p className="etiqueta mb-2">Empezar ahora</p>
      {plan?.dias.length ? (
        <DiasRutina dias={plan.dias} siguienteId={plan.siguienteDiaId} destacar="primario" />
      ) : (
        <p className="text-sm text-tenue">
          {plan ? "Su rutina no tiene días todavía." : "Asígnale una rutina para empezar sesiones sin agendarlas."}{" "}
          <Link href={plan ? `/entrenamiento/planes/${plan.id}` : `/alumnos/${alumnoId}`} className="inline-flex items-center gap-1 font-medium text-tinta underline underline-offset-2 hover:no-underline">
            <ListChecks aria-hidden className="size-3.5" /> {plan ? "Abrir rutina" : "Asignar rutina"}
          </Link>
        </p>
      )}
    </div>
  );
}

function ListaSesiones({ sesiones, vacio = "Sin sesiones todavía." }: { sesiones: FilaSesion[]; vacio?: string }) {
  if (!sesiones.length) return <p className="px-4 py-4 text-sm text-tenue sm:px-5">{vacio}</p>;
  return (
    <ul className="divide-y divide-linea">
      {sesiones.map((s) => {
        const estado = ESTADO[s.estado] ?? { texto: s.estado, punto: "bg-tenue/60" };
        return (
          <li key={s.id}>
            <Link
              href={`/sesiones/${s.id}`}
              className={`grid grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-3 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40 sm:px-5 ${
                s.estado === "en_curso" ? "muesca bg-hueso/60" : ""
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{s.dia ?? "Sesión libre"}</span>
                <span className="cifra block truncate text-xs text-tenue">
                  {s.fecha ? `${etiquetaDiaLarga(partesLocales(s.fecha).fecha)}, ${hora(s.fecha)}` : "Sin fecha"}
                  {s.rpe !== null && ` · RPE ${numero(s.rpe)}`}
                </span>
              </span>
              <span
                className={`inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] px-2 text-xs font-medium ${
                  s.estado === "en_curso" ? "bg-tinta text-sobre-tinta" : "bg-hueso"
                }`}
              >
                <span aria-hidden className={`size-1.5 rounded-[1px] ${estado.punto}`} />
                {s.estado === "en_curso" ? "Continuar" : estado.texto}
              </span>
              <ChevronRight aria-hidden className="size-4 text-tenue" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Todas las sesiones de un alumno, filtrables por estado, con su rutina arriba. Paginadas en la base. */
async function HistorialAlumno({
  alumno,
  plan,
  estado,
  pagina: paginaParametro,
  q,
}: {
  alumno: Alumno;
  plan: PlanActivo | null;
  estado: string | string[] | undefined;
  pagina: string | string[] | undefined;
  /** Busca por el día de la rutina o la fecha ("pierna", "15 de octubre"). */
  q: string;
}) {
  const { supabase } = await obtenerContexto();
  const elegido = FILTROS.find((f) => f.valor === estado) ?? FILTROS[0];
  const url = (cambios: { estado?: string; pagina?: number }) =>
    conParametros("/sesiones", { alumno: alumno.id, q, estado: cambios.estado ?? elegido.valor, pagina: cambios.pagina ?? 1 });

  let sesiones: FilaSesion[];
  let total: number;
  let pagina: number;
  let cuentas: number[];
  if (q) {
    // La búsqueda compara con la fecha escrita ("15 de octubre"), que la base no conoce:
    // se filtra en el servidor sobre las más recientes, con tope.
    const cumple = (f: (typeof FILTROS)[number], e: string) => !f.estados || (f.estados as readonly string[]).includes(e);
    const coincide = (s: FilaSesion) =>
      normalizar(`${s.dia ?? "Sesión libre"} ${s.fecha ? etiquetaDiaLarga(partesLocales(s.fecha).fecha) : ""}`).includes(normalizar(q));
    const { data } = await paginaSesionesAlumno(supabase, alumno.id, null, 0, TOPE_BUSQUEDA - 1);
    const encontradas = data.filter(coincide);
    const filtradas = encontradas.filter((s) => cumple(elegido, s.estado));
    total = filtradas.length;
    pagina = leerPagina(paginaParametro, total, POR_PAGINA);
    sesiones = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
    cuentas = FILTROS.map((f) => encontradas.filter((s) => cumple(f, s.estado)).length);
  } else {
    const [resultado, conteos] = await Promise.all([
      consultarPagina(
        (desde, hasta) => paginaSesionesAlumno(supabase, alumno.id, elegido.estados, desde, hasta),
        paginaPedida(paginaParametro),
      ),
      contarSesionesAlumno(supabase, alumno.id, FILTROS.map((f) => f.estados)),
    ]);
    ({ filas: sesiones, total, pagina } = resultado);
    cuentas = conteos;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Encabezado
        volver={{ href: "/sesiones", texto: "Sesiones" }}
        titulo={`${alumno.nombres} ${alumno.apellidos}`}
        figura={<Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="xl" />}
        descripcion={plan ? `Rutina activa: ${plan.nombre}` : "Sin rutina activa"}
        acciones={
          <>
            <Buscador q={q} ocultos={{ alumno: alumno.id, estado: elegido.valor || undefined }} marcador="Buscar por día o fecha" />
            <EnlaceBoton href={`/progreso?alumno=${alumno.id}`} variante="secundario">
              Ver progreso
            </EnlaceBoton>
          </>
        }
      />
      <Tarjeta className="mb-6 overflow-hidden">
        <Rutina alumnoId={alumno.id} plan={plan} />
      </Tarjeta>

      <nav aria-label="Filtrar por estado" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto`}>
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={url({ estado: f.valor })}
            scroll={false}
            aria-current={f === elegido ? "true" : undefined}
            className={`${claseSegmento(f === elegido)} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap`}
          >
            {f.texto}
            <span className="cifra text-xs opacity-70">{cuentas[FILTROS.indexOf(f)]}</span>
          </Link>
        ))}
      </nav>

      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta titulo="Sesiones" accion={<span className="cifra text-xs text-tenue">{total}</span>} />
        <ListaSesiones sesiones={sesiones} vacio={q ? `Ninguna sesión coincide con «${q}».` : "Sin sesiones en este estado."} />
        <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
      </Tarjeta>
    </div>
  );
}
