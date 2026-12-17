import "server-only";
import type { Contexto } from "@/lib/sesion";
import type { SesionSerieFila } from "@/lib/supabase/tipos-bd";

type Supabase = Contexto["supabase"];

/** Consultas `in(...)` por lotes: con cientos de ids la URL de PostgREST se haría demasiado larga. */
async function porLotes<T>(ids: string[], consulta: (lote: string[]) => PromiseLike<{ data: T[] | null }>, tamano = 100) {
  const unicos = [...new Set(ids)];
  const resultados: T[] = [];
  for (let i = 0; i < unicos.length; i += tamano) {
    const { data } = await consulta(unicos.slice(i, i + tamano));
    resultados.push(...(data ?? []));
  }
  return resultados;
}

export type Serie = Pick<SesionSerieFila, "id" | "numero_serie" | "peso" | "unidad_peso" | "repeticiones" | "rpe" | "completada">;

export type EjercicioDeSesion = {
  id: string;
  ejercicioId: string;
  nombre: string;
  /** Lo que pedía el plan (si el ejercicio viene del plan). */
  prescripcion: { series: number | null; repeticiones: string | null; peso: number | null; unidad: string; rir: number | null; descanso: number | null } | null;
  series: Serie[];
  /** Nombre del ejercicio del plan, si el alumno lo cambió por este desde su app. */
  cambiadoDe: string | null;
  /** Lo que hizo la última vez que entrenó este ejercicio (series completadas). */
  ultimaVez: { fecha: string; series: Serie[] } | null;
};

const COLUMNAS_SERIE = "id, sesion_ejercicio_id, numero_serie, peso, unidad_peso, repeticiones, rpe, completada";

/** Una sesión lista para registrar: alumno, día del plan, ejercicios con prescripción, series y la referencia anterior. */
export async function cargarSesion(supabase: Supabase, sesionId: string) {
  const { data: sesion } = await supabase
    .from("sesiones")
    .select("id, alumno_id, plan_id, plan_dia_id, programada_para, iniciada_en, completada_en, estado, rpe_sesion, notas, registrada_por_alumno, comentario_alumno")
    .eq("id", sesionId)
    .maybeSingle();
  if (!sesion) return null;

  const [{ data: alumno }, { data: dia }, { data: plan }, { data: ejerciciosSesion }] = await Promise.all([
    supabase.from("alumnos").select("id, nombres, apellidos").eq("id", sesion.alumno_id).maybeSingle(),
    sesion.plan_dia_id ? supabase.from("plan_dias").select("nombre, orden").eq("id", sesion.plan_dia_id).maybeSingle() : Promise.resolve({ data: null }),
    sesion.plan_id ? supabase.from("planes").select("id, nombre").eq("id", sesion.plan_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("sesion_ejercicios").select("id, plan_ejercicio_id, ejercicio_id, orden, prescripcion, cambiado_de").eq("sesion_id", sesionId).order("orden"),
  ]);
  const lista = ejerciciosSesion ?? [];
  const ejercicioIds = [...new Set(lista.map((e) => e.ejercicio_id))];
  // La copia guardada en la sesión manda; el plan en vivo solo cubre filas sin copia.
  const prescritosIds = lista.flatMap((e) => (!e.prescripcion && e.plan_ejercicio_id ? [e.plan_ejercicio_id] : []));

  const [nombres, prescritos, series, anteriores] = await Promise.all([
    porLotes([...ejercicioIds, ...lista.flatMap((e) => (e.cambiado_de ? [e.cambiado_de] : []))], (l) =>
      supabase.from("ejercicios").select("id, nombre").in("id", l),
    ),
    porLotes(prescritosIds, (l) =>
      supabase.from("plan_ejercicios").select("id, series, repeticiones, peso, unidad_peso, rir, descanso_segundos").in("id", l),
    ),
    porLotes(
      lista.map((e) => e.id),
      (l) => supabase.from("sesion_series").select(COLUMNAS_SERIE).in("sesion_ejercicio_id", l).order("numero_serie"),
    ),
    ultimaVezPorEjercicio(supabase, sesion.alumno_id, sesionId, ejercicioIds),
  ]);

  const nombreDe = new Map(nombres.map((e) => [e.id, e.nombre]));
  const prescritoDe = new Map(prescritos.map((p) => [p.id, p]));
  const seriesDe = Map.groupBy(series, (s) => s.sesion_ejercicio_id);

  const ejercicios: EjercicioDeSesion[] = lista.map((e) => {
    const p = e.prescripcion ?? (e.plan_ejercicio_id ? prescritoDe.get(e.plan_ejercicio_id) : undefined);
    return {
      id: e.id,
      ejercicioId: e.ejercicio_id,
      nombre: nombreDe.get(e.ejercicio_id) ?? "Ejercicio no disponible",
      prescripcion: p
        ? { series: p.series, repeticiones: p.repeticiones, peso: p.peso, unidad: p.unidad_peso, rir: p.rir, descanso: p.descanso_segundos }
        : null,
      series: (seriesDe.get(e.id) ?? []).sort((a, b) => a.numero_serie - b.numero_serie),
      cambiadoDe: e.cambiado_de ? (nombreDe.get(e.cambiado_de) ?? "otro ejercicio") : null,
      ultimaVez: anteriores.get(e.ejercicio_id) ?? null,
    };
  });

  return { sesion, alumno, dia, plan, ejercicios };
}

/** Para cada ejercicio, las series completadas de la sesión más reciente (anterior a esta) en que el alumno lo hizo. */
async function ultimaVezPorEjercicio(supabase: Supabase, alumnoId: string, excluir: string, ejercicioIds: string[]) {
  const resultado = new Map<string, { fecha: string; series: Serie[] }>();
  if (!ejercicioIds.length) return resultado;
  const { data: previas } = await supabase
    .from("sesiones")
    .select("id, completada_en, programada_para")
    .eq("alumno_id", alumnoId)
    .eq("estado", "completada")
    .neq("id", excluir)
    .order("completada_en", { ascending: false, nullsFirst: false })
    .limit(40);
  if (!previas?.length) return resultado;

  const fechaDe = new Map(previas.map((s) => [s.id, s.completada_en ?? s.programada_para ?? ""]));
  const orden = new Map(previas.map((s, i) => [s.id, i]));
  const ejercicios = await porLotes(
    previas.map((s) => s.id),
    (l) => supabase.from("sesion_ejercicios").select("id, sesion_id, ejercicio_id").in("sesion_id", l).in("ejercicio_id", ejercicioIds),
  );
  // La sesión más reciente de cada ejercicio.
  const elegido = new Map<string, (typeof ejercicios)[number]>();
  for (const e of ejercicios.sort((a, b) => (orden.get(a.sesion_id) ?? 0) - (orden.get(b.sesion_id) ?? 0))) {
    if (!elegido.has(e.ejercicio_id)) elegido.set(e.ejercicio_id, e);
  }
  const series = await porLotes(
    [...elegido.values()].map((e) => e.id),
    (l) => supabase.from("sesion_series").select(COLUMNAS_SERIE).in("sesion_ejercicio_id", l).eq("completada", true).order("numero_serie"),
  );
  const seriesDe = Map.groupBy(series, (s) => s.sesion_ejercicio_id);
  for (const [ejercicioId, e] of elegido) {
    const hechas = seriesDe.get(e.id) ?? [];
    if (hechas.length) resultado.set(ejercicioId, { fecha: fechaDe.get(e.sesion_id) ?? "", series: hechas });
  }
  return resultado;
}

const A_KG = 0.45359237;
export const aKg = (peso: number, unidad: string) => (unidad === "lb" ? peso * A_KG : peso);

/** 1RM estimado (Epley). Solo con 1–12 repeticiones: más allá la fórmula deja de ser fiable. */
export const unoRM = (pesoKg: number, reps: number) => (reps >= 1 && reps <= 12 ? (reps === 1 ? pesoKg : pesoKg * (1 + reps / 30)) : null);

export type SesionHecha = {
  id: string;
  fecha: string;
  dia: string | null;
  rpe: number | null;
  /** Por ejercicio: mejor serie, 1RM estimado, volumen (kg × reps de las series completadas) y cada serie hecha, en orden. */
  ejercicios: {
    ejercicioId: string;
    series: number;
    mejorPesoKg: number | null;
    mejorReps: number | null;
    unoRM: number | null;
    volumenKg: number;
    hechas: { pesoKg: number | null; reps: number | null; rpe: number | null }[];
  }[];
};

/** Sesiones completadas de un alumno (las más recientes primero), con lo hecho en cada ejercicio. */
export async function historialSesiones(supabase: Supabase, alumnoId: string, limite = 100) {
  const { data: sesiones } = await supabase
    .from("sesiones")
    .select("id, plan_dia_id, completada_en, programada_para, rpe_sesion")
    .eq("alumno_id", alumnoId)
    .eq("estado", "completada")
    .order("completada_en", { ascending: false, nullsFirst: false })
    .limit(limite);
  const lista = sesiones ?? [];
  if (!lista.length) return { sesiones: [] as SesionHecha[], nombres: new Map<string, string>() };

  const [dias, ejercicios] = await Promise.all([
    porLotes(
      lista.flatMap((s) => (s.plan_dia_id ? [s.plan_dia_id] : [])),
      (l) => supabase.from("plan_dias").select("id, nombre").in("id", l),
    ),
    porLotes(
      lista.map((s) => s.id),
      (l) => supabase.from("sesion_ejercicios").select("id, sesion_id, ejercicio_id").in("sesion_id", l),
    ),
  ]);
  const [series, nombres] = await Promise.all([
    porLotes(
      ejercicios.map((e) => e.id),
      (l) => supabase.from("sesion_series").select(COLUMNAS_SERIE).in("sesion_ejercicio_id", l).eq("completada", true),
    ),
    porLotes(
      ejercicios.map((e) => e.ejercicio_id),
      (l) => supabase.from("ejercicios").select("id, nombre").in("id", l),
    ),
  ]);

  const diaDe = new Map(dias.map((d) => [d.id, d.nombre]));
  const seriesDe = Map.groupBy(series, (s) => s.sesion_ejercicio_id);
  const ejerciciosDe = Map.groupBy(ejercicios, (e) => e.sesion_id);

  const resultado: SesionHecha[] = lista.map((s) => ({
    id: s.id,
    fecha: s.completada_en ?? s.programada_para ?? "",
    dia: s.plan_dia_id ? (diaDe.get(s.plan_dia_id) ?? null) : null,
    rpe: s.rpe_sesion,
    ejercicios: (ejerciciosDe.get(s.id) ?? []).flatMap((e) => {
      const hechas = seriesDe.get(e.id) ?? [];
      if (!hechas.length) return [];
      let mejorPesoKg: number | null = null;
      let mejorReps: number | null = null;
      let mejor1RM: number | null = null;
      let volumenKg = 0;
      for (const serie of hechas) {
        const kg = serie.peso !== null ? aKg(serie.peso, serie.unidad_peso) : null;
        if (kg !== null && serie.repeticiones) volumenKg += kg * serie.repeticiones;
        if (kg !== null && (mejorPesoKg === null || kg > mejorPesoKg || (kg === mejorPesoKg && (serie.repeticiones ?? 0) > (mejorReps ?? 0)))) {
          mejorPesoKg = kg;
          mejorReps = serie.repeticiones;
        }
        const rm = kg !== null && serie.repeticiones ? unoRM(kg, serie.repeticiones) : null;
        if (rm !== null && (mejor1RM === null || rm > mejor1RM)) mejor1RM = rm;
      }
      const detalle = hechas
        .toSorted((a, b) => a.numero_serie - b.numero_serie)
        .map((x) => ({ pesoKg: x.peso !== null ? aKg(x.peso, x.unidad_peso) : null, reps: x.repeticiones, rpe: x.rpe }));
      return [{ ejercicioId: e.ejercicio_id, series: hechas.length, mejorPesoKg, mejorReps, unoRM: mejor1RM, volumenKg, hechas: detalle }];
    }),
  }));

  return { sesiones: resultado, nombres: new Map(nombres.map((e) => [e.id, e.nombre])) };
}

export type FilaSesion = {
  id: string;
  alumnoId: string;
  estado: string;
  /** Cuándo ocurre o ocurrió: programada, o si no, iniciada o completada. */
  fecha: string | null;
  rpe: number | null;
  dia: string | null;
};

const COLUMNAS_FILA = "id, alumno_id, plan_dia_id, programada_para, iniciada_en, completada_en, estado, rpe_sesion";
type FilaBd = {
  id: string;
  alumno_id: string;
  plan_dia_id: string | null;
  programada_para: string | null;
  iniciada_en: string | null;
  completada_en: string | null;
  estado: string;
  rpe_sesion: number | null;
};

/** Filas de la base a filas de la lista, con el nombre del día del plan. */
async function aFilas(supabase: Supabase, sesiones: FilaBd[]): Promise<FilaSesion[]> {
  const dias = await porLotes(
    sesiones.flatMap((s) => (s.plan_dia_id ? [s.plan_dia_id] : [])),
    (l) => supabase.from("plan_dias").select("id, nombre").in("id", l),
  );
  const diaDe = new Map(dias.map((d) => [d.id, d.nombre]));
  return sesiones.map((s) => ({
    id: s.id,
    alumnoId: s.alumno_id,
    estado: s.estado,
    fecha: s.programada_para ?? s.iniciada_en ?? s.completada_en,
    rpe: s.rpe_sesion,
    dia: s.plan_dia_id ? (diaDe.get(s.plan_dia_id) ?? null) : null,
  }));
}

export type AlumnoConSesiones = {
  id: string;
  nombres: string;
  apellidos: string;
  estado: string;
  /** Fecha de su sesión más reciente (null si no tiene). */
  ultima: string | null;
};

/**
 * Índice de Sesiones: cada alumno con la fecha de su última sesión, sin traer el historial.
 * Una sola petición: PostgREST embebe solo la sesión más reciente de cada alumno.
 */
export async function alumnosConUltimaSesion(supabase: Supabase) {
  const { data, error } = await supabase
    .from("alumnos")
    .select("id, nombres, apellidos, estado, sesiones(programada_para)")
    .order("programada_para", { referencedTable: "sesiones", ascending: false, nullsFirst: false })
    .limit(1, { referencedTable: "sesiones" })
    // Tope de seguridad, como el selector de alumnos del calendario.
    .limit(1000);
  // tipos-bd.ts no declara relaciones: el embebido se tipa a mano.
  const filas = (data ?? []) as unknown as (Omit<AlumnoConSesiones, "ultima"> & { sesiones: { programada_para: string | null }[] })[];
  return {
    error,
    alumnos: filas.map(({ sesiones, ...a }): AlumnoConSesiones & { conSesiones: boolean } => ({
      ...a,
      ultima: sesiones[0]?.programada_para ?? null,
      conSesiones: sesiones.length > 0,
    })),
  };
}

/** Sesiones en curso del espacio (pocas: se cierran al terminar). Van primero en el índice. */
export async function sesionesEnCurso(supabase: Supabase) {
  const { data } = await supabase.from("sesiones").select(COLUMNAS_FILA).eq("estado", "en_curso").limit(100);
  return aFilas(supabase, data ?? []);
}

/** Desde cuándo una sesión agendada sin empezar sigue "por hacer": el alumno puede llegar tarde. */
const desdePorHacer = () => new Date(Date.now() - 6 * 3600_000).toISOString();

/** Cuántas sesiones hay por hacer y hechas (conteos en la base, sin traer filas). */
export async function contarSesiones(supabase: Supabase, alumnoIds: string[] | null) {
  const contar = async (tipo: "por_hacer" | "hechas") => {
    let consulta = supabase.from("sesiones").select("id", { count: "exact", head: true });
    consulta = tipo === "por_hacer" ? consulta.eq("estado", "programada").gte("programada_para", desdePorHacer()) : consulta.eq("estado", "completada");
    if (alumnoIds) consulta = consulta.in("alumno_id", alumnoIds);
    return (await consulta).count ?? 0;
  };
  const [porHacer, hechas] = await Promise.all([contar("por_hacer"), contar("hechas")]);
  return { porHacer, hechas };
}

/**
 * Una página de las sesiones del espacio, con el total para paginar:
 * - `por_hacer`: agendadas sin empezar, de la más cercana a la más lejana. Incluye las de las
 *   últimas horas que aún no empiezan (el alumno puede llegar tarde).
 * - `hechas`: terminadas, de la más reciente a la más vieja, fechadas por cuándo terminaron.
 * Con `alumnoIds`, solo las de esos alumnos (búsqueda por nombre).
 */
export async function paginaSesiones(
  supabase: Supabase,
  tipo: "por_hacer" | "hechas",
  alumnoIds: string[] | null,
  desde: number,
  hasta: number,
) {
  let consulta = supabase.from("sesiones").select(COLUMNAS_FILA, { count: "exact" });
  consulta =
    tipo === "por_hacer"
      ? consulta
          .eq("estado", "programada")
          .gte("programada_para", desdePorHacer())
          .order("programada_para", { ascending: true })
      : consulta.eq("estado", "completada").order("completada_en", { ascending: false, nullsFirst: false });
  if (alumnoIds) consulta = consulta.in("alumno_id", alumnoIds);
  const { data, error, count } = await consulta.order("id").range(desde, hasta);
  const filas = await aFilas(supabase, data ?? []);
  return {
    data: tipo === "hechas" ? filas.map((f, i) => ({ ...f, fecha: data?.[i]?.completada_en ?? f.fecha })) : filas,
    error,
    count,
  };
}


/** Una página del historial de un alumno, de la más reciente a la más vieja, con el total para paginar. */
export async function paginaSesionesAlumno(
  supabase: Supabase,
  alumnoId: string,
  estados: readonly string[] | null,
  desde: number,
  hasta: number,
) {
  let consulta = supabase
    .from("sesiones")
    .select(COLUMNAS_FILA, { count: "exact" })
    .eq("alumno_id", alumnoId)
    .order("programada_para", { ascending: false, nullsFirst: false })
    .order("id")
    .range(desde, hasta);
  if (estados) consulta = consulta.in("estado", estados);
  const { data, error, count } = await consulta;
  return { data: await aFilas(supabase, data ?? []), error, count };
}

/** Cuántas sesiones tiene el alumno en cada estado (conteos en la base, sin traer filas). */
export async function contarSesionesAlumno(supabase: Supabase, alumnoId: string, grupos: readonly (readonly string[] | null)[]) {
  return Promise.all(
    grupos.map(async (estados) => {
      let consulta = supabase.from("sesiones").select("id", { count: "exact", head: true }).eq("alumno_id", alumnoId);
      if (estados) consulta = consulta.in("estado", estados);
      return (await consulta).count ?? 0;
    }),
  );
}
