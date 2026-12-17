import "server-only";
import type { Contexto } from "@/lib/sesion";
import type { FilaHistorialProgreso } from "@/lib/supabase/tipos-bd";
import { inicioSemana, partesLocales, sumarDias } from "@/lib/calendario";
import { historialSesiones, unoRM as estimar1RM, type SesionHecha } from "./sesiones";

type Supabase = Contexto["supabase"];

const DIA_MS = 24 * 60 * 60 * 1000;

async function porLotes<T>(ids: string[], consulta: (lote: string[]) => PromiseLike<{ data: T[] | null }>, tamano = 100) {
  const unicos = [...new Set(ids)];
  const resultados: T[] = [];
  for (let i = 0; i < unicos.length; i += tamano) resultados.push(...((await consulta(unicos.slice(i, i + tamano))).data ?? []));
  return resultados;
}

/** Asistencia: de las citas ya resueltas, cuántas se hicieron. null si no hay ninguna resuelta. */
const tasa = (hechas: number, faltas: number) => (hechas + faltas ? Math.round((hechas / (hechas + faltas)) * 100) : null);

export type FilaResumen = {
  id: string;
  nombre: string;
  nombres: string;
  apellidos: string;
  pesoActual: number | null;
  /** Cambio de peso desde la primera medición. */
  cambioPeso: number | null;
  ultimaMedicion: string | null;
  diasSinMedir: number | null;
  sesiones30: number;
  ultimaSesion: string | null;
  asistencia30: number | null;
};

/** Una fila por alumno activo: lo que el entrenador mira para decidir a quién atender. */
export async function resumenAlumnos(supabase: Supabase): Promise<FilaResumen[]> {
  const { data: alumnos } = await supabase.from("alumnos").select("id, nombres, apellidos").eq("estado", "activo").order("nombres").limit(1000);
  const lista = alumnos ?? [];
  if (!lista.length) return [];
  const ids = lista.map((a) => a.id);
  const ahora = Date.now();
  const hace30 = new Date(ahora - 30 * DIA_MS).toISOString();

  const [mediciones, sesiones, citas] = await Promise.all([
    porLotes(ids, (l) =>
      supabase.from("mediciones").select("alumno_id, medido_en, peso_kg").in("alumno_id", l).not("peso_kg", "is", null).order("medido_en"),
    ),
    porLotes(ids, (l) =>
      supabase.from("sesiones").select("alumno_id, completada_en").in("alumno_id", l).eq("estado", "completada").order("completada_en"),
    ),
    porLotes(ids, (l) =>
      supabase.from("citas").select("alumno_id, estado").in("alumno_id", l).in("estado", ["completada", "no_asistio"]).gte("inicia_en", hace30).lte("inicia_en", new Date(ahora).toISOString()),
    ),
  ]);
  const medicionesDe = Map.groupBy(mediciones, (m) => m.alumno_id);
  const sesionesDe = Map.groupBy(sesiones, (s) => s.alumno_id);
  const citasDe = Map.groupBy(citas, (c) => c.alumno_id);

  return lista.map((a) => {
    const m = medicionesDe.get(a.id) ?? [];
    const s = sesionesDe.get(a.id) ?? [];
    const c = citasDe.get(a.id) ?? [];
    const ultima = m.at(-1);
    return {
      id: a.id,
      nombre: `${a.nombres} ${a.apellidos}`,
      nombres: a.nombres,
      apellidos: a.apellidos,
      pesoActual: ultima?.peso_kg ?? null,
      cambioPeso: m.length > 1 ? ultima!.peso_kg! - m[0].peso_kg! : null,
      ultimaMedicion: ultima?.medido_en ?? null,
      diasSinMedir: ultima ? Math.floor((ahora - new Date(ultima.medido_en).getTime()) / DIA_MS) : null,
      sesiones30: s.filter((x) => x.completada_en && x.completada_en >= hace30).length,
      ultimaSesion: s.at(-1)?.completada_en ?? null,
      asistencia30: tasa(c.filter((x) => x.estado === "completada").length, c.filter((x) => x.estado === "no_asistio").length),
    };
  });
}

/** Lo hecho en un ejercicio en una sesión, ya resumido para las gráficas. */
export type RegistroEjercicio = {
  fecha: string;
  /** 1RM estimado (Epley, mejor serie de 1–12 reps), kg. */
  unoRM: number | null;
  /** Carga más alta levantada en la sesión, kg. */
  cargaMax: number | null;
  /** Volumen de la sesión (kg × reps de las series completadas). */
  volumen: number;
  series: number;
  /** RPE y RIR medios de las series que los anotaron. */
  rpe: number | null;
  rir: number | null;
  nota: string;
};

export type EjercicioProgreso = {
  ejercicioId: string;
  nombre: string;
  sesiones: number;
  primeraFecha: string;
  ultimaFecha: string;
  /** 1RM estimado de la primera y la última sesión con dato (kg). */
  unoRMInicial: number | null;
  unoRMActual: number | null;
  /** Mejor serie de la última sesión. */
  ultimaMejor: { pesoKg: number | null; reps: number | null };
  /** Para la gráfica: 1RM estimado por sesión. */
  serie: { fecha: string; valor: number; nota: string }[];
  /** Cada sesión de este ejercicio, de la más antigua a la más reciente, con todas las métricas. */
  registros: RegistroEjercicio[];
};

/** Series semanales por grupo muscular: últimas 4 semanas frente a las 4 anteriores (promedio por semana). */
export type VolumenGrupo = { grupo: string; actual: number; anterior: number };

export const MEDIDAS = [
  ["cintura_cm", "Cintura"],
  ["cadera_cm", "Cadera"],
  ["pecho_cm", "Pecho"],
  ["brazo_der_cm", "Brazo derecho"],
  ["brazo_izq_cm", "Brazo izquierdo"],
  ["muslo_der_cm", "Muslo derecho"],
  ["muslo_izq_cm", "Muslo izquierdo"],
] as const;

/** Todo el progreso de un alumno. */
export async function progresoAlumno(supabase: Supabase, alumnoId: string) {
  const ahora = Date.now();
  const hace90 = new Date(ahora - 90 * DIA_MS).toISOString();
  const [{ data: alumno }, { data: mediciones }, { data: objetivo }, { data: citas }, historial] = await Promise.all([
    supabase.from("alumnos").select("id, nombres, apellidos, estado").eq("id", alumnoId).maybeSingle(),
    supabase.from("mediciones").select("*").eq("alumno_id", alumnoId).order("medido_en").limit(500),
    supabase
      .from("objetivos_alumno")
      .select("nombre, tipo, valor_meta, unidad, fecha_meta")
      .eq("alumno_id", alumnoId)
      .eq("es_principal", true)
      .eq("estado", "activo")
      .maybeSingle(),
    supabase
      .from("citas")
      .select("estado")
      .eq("alumno_id", alumnoId)
      .in("estado", ["completada", "no_asistio"])
      .gte("inicia_en", hace90)
      .lte("inicia_en", new Date(ahora).toISOString()),
    historialProgreso(supabase, alumnoId, 200),
  ]);
  if (!alumno) return null;

  const m = mediciones ?? [];
  const conPeso = m.filter((x) => x.peso_kg !== null);
  const conGrasa = m.filter((x) => x.grasa_corporal_pct !== null);
  const medidas = MEDIDAS.flatMap(([clave, etiqueta]) => {
    const con = m.filter((x) => x[clave] !== null);
    if (!con.length) return [];
    return [
      {
        clave,
        etiqueta,
        inicial: Number(con[0][clave]),
        actual: Number(con.at(-1)![clave]),
        desde: con[0].medido_en,
        mediciones: con.length,
        puntos: con.map((x) => ({ fecha: x.medido_en, valor: Number(x[clave]) })),
      },
    ];
  });

  const hechas = (citas ?? []).filter((c) => c.estado === "completada").length;
  const faltas = (citas ?? []).filter((c) => c.estado === "no_asistio").length;

  return {
    alumno,
    objetivo,
    peso: conPeso.map((x) => ({ fecha: x.medido_en, valor: Number(x.peso_kg) })),
    grasa: conGrasa.map((x) => ({ fecha: x.medido_en, valor: Number(x.grasa_corporal_pct) })),
    medidas,
    ultimaMedicion: m.at(-1)?.medido_en ?? null,
    asistencia90: { porcentaje: tasa(hechas, faltas), hechas, faltas },
    sesiones: historial.sesiones,
    semanas: sesionesPorSemana(historial.sesiones, 12),
    ejercicios: progresoPorEjercicio(historial.sesiones, historial.nombres, historial.rir),
    gruposSemana: historial.grupos ? volumenPorGrupo(historial.sesiones, historial.grupos) : null,
  };
}

/** Sesiones completadas en cada una de las últimas N semanas (lunes a domingo, Bogotá), de la más antigua a la actual. */
function sesionesPorSemana(sesiones: SesionHecha[], semanas: number) {
  const esta = inicioSemana(partesLocales(new Date().toISOString()).fecha);
  const inicios = Array.from({ length: semanas }, (_, i) => sumarDias(esta, -7 * (semanas - 1 - i)));
  const cuenta = new Map(inicios.map((d) => [d, 0]));
  for (const s of sesiones) {
    if (!s.fecha) continue;
    const lunes = inicioSemana(partesLocales(s.fecha).fecha);
    if (cuenta.has(lunes)) cuenta.set(lunes, cuenta.get(lunes)! + 1);
  }
  return inicios.map((lunes) => ({ lunes, valor: cuenta.get(lunes)! }));
}

/** Por ejercicio: cuántas veces se entrenó y cómo evolucionaron 1RM, carga, volumen y esfuerzo. Los más entrenados primero. */
function progresoPorEjercicio(sesiones: SesionHecha[], nombres: Map<string, string>, rir: Map<string, number>): EjercicioProgreso[] {
  const porEjercicio = new Map<string, { sesionId: string; fecha: string; e: SesionHecha["ejercicios"][number] }[]>();
  // Del más antiguo al más reciente.
  for (const s of [...sesiones].reverse()) {
    for (const e of s.ejercicios) {
      const lista = porEjercicio.get(e.ejercicioId) ?? [];
      lista.push({ sesionId: s.id, fecha: s.fecha, e });
      porEjercicio.set(e.ejercicioId, lista);
    }
  }
  const redondear = (v: number) => Math.round(v * 10) / 10;
  const media = (v: (number | null)[]) => {
    const con = v.filter((x): x is number => x !== null);
    return con.length ? redondear(con.reduce((t, x) => t + x, 0) / con.length) : null;
  };
  return [...porEjercicio]
    .map(([ejercicioId, registros]) => {
      const conRM = registros.filter((r) => r.e.unoRM !== null);
      const ultimo = registros.at(-1)!;
      return {
        ejercicioId,
        nombre: nombres.get(ejercicioId) ?? "Ejercicio",
        sesiones: registros.length,
        primeraFecha: registros[0].fecha,
        ultimaFecha: ultimo.fecha,
        unoRMInicial: conRM[0]?.e.unoRM ?? null,
        unoRMActual: conRM.at(-1)?.e.unoRM ?? null,
        ultimaMejor: { pesoKg: ultimo.e.mejorPesoKg, reps: ultimo.e.mejorReps },
        serie: conRM.map((r) => ({
          fecha: r.fecha,
          valor: redondear(r.e.unoRM!),
          nota: r.e.mejorPesoKg !== null ? `Mejor serie: ${redondear(r.e.mejorPesoKg)} kg × ${r.e.mejorReps ?? "—"}` : "",
        })),
        registros: registros.map((r) => {
          const cargas = r.e.hechas.flatMap((h) => (h.pesoKg !== null && (h.reps ?? 0) > 0 ? [h.pesoKg] : []));
          return {
            fecha: r.fecha,
            unoRM: r.e.unoRM !== null ? redondear(r.e.unoRM) : null,
            cargaMax: cargas.length ? redondear(Math.max(...cargas)) : null,
            volumen: Math.round(r.e.volumenKg),
            series: r.e.series,
            rpe: media(r.e.hechas.map((h) => h.rpe)),
            rir: rir.get(`${r.sesionId}:${ejercicioId}`) ?? null,
            nota: r.e.mejorPesoKg !== null ? `Mejor serie ${redondear(r.e.mejorPesoKg)} kg × ${r.e.mejorReps ?? "—"}` : `${r.e.series} series`,
          };
        }),
      };
    })
    .sort((a, b) => b.sesiones - a.sesiones || b.ultimaFecha.localeCompare(a.ultimaFecha));
}

/**
 * Series completadas por grupo muscular y semana: cada serie cuenta 1 para los grupos principales del
 * ejercicio y 0,5 para los secundarios (conteo fraccional habitual). Promedio semanal de las últimas
 * 4 semanas frente a las 4 anteriores. Solo grupos con alguna serie.
 */
function volumenPorGrupo(sesiones: SesionHecha[], grupos: Map<string, { principales: string[]; secundarios: string[] }>): VolumenGrupo[] {
  const esta = inicioSemana(partesLocales(new Date().toISOString()).fecha);
  const corte = sumarDias(esta, -21); // lunes de hace 3 semanas: 4 semanas con la actual
  const inicio = sumarDias(corte, -28);
  const cuenta = new Map<string, { actual: number; anterior: number }>();
  for (const s of sesiones) {
    if (!s.fecha) continue;
    const dia = partesLocales(s.fecha).fecha;
    if (dia < inicio) continue;
    const clave = dia >= corte ? "actual" : "anterior";
    for (const e of s.ejercicios) {
      const g = grupos.get(e.ejercicioId);
      if (!g) continue;
      const sumar = (grupo: string, peso: number) => {
        const fila = cuenta.get(grupo) ?? { actual: 0, anterior: 0 };
        fila[clave] += e.series * peso;
        cuenta.set(grupo, fila);
      };
      for (const p of g.principales) sumar(p, 1);
      for (const p of g.secundarios) if (!g.principales.includes(p)) sumar(p, 0.5);
    }
  }
  return [...cuenta]
    .map(([grupo, c]) => ({ grupo, actual: Math.round((c.actual / 4) * 10) / 10, anterior: Math.round((c.anterior / 4) * 10) / 10 }))
    .filter((g) => g.actual > 0 || g.anterior > 0)
    .sort((a, b) => b.actual - a.actual || b.anterior - a.anterior);
}

/**
 * Historial del alumno en una sola consulta (RPC `historial_progreso_alumno`, migración 20261206120000),
 * con los grupos musculares de cada ejercicio y el RIR. Si la función aún no existe en la base, cae al
 * camino anterior (varias consultas encadenadas) sin grupos ni RIR.
 */
async function historialProgreso(supabase: Supabase, alumnoId: string, limite: number) {
  const { data, error } = await supabase.rpc("historial_progreso_alumno", { p_alumno_id: alumnoId, p_limite: limite });
  if (error || !data) {
    const viejo = await historialSesiones(supabase, alumnoId, limite);
    return { ...viejo, grupos: null, rir: new Map<string, number>() };
  }
  return armarHistorial(data);
}

/** Filas planas (una por serie completada) → sesiones con el resumen de cada ejercicio, nombres, grupos y RIR. */
function armarHistorial(data: FilaHistorialProgreso[]) {
  const nombres = new Map<string, string>();
  const grupos = new Map<string, { principales: string[]; secundarios: string[] }>();
  const rirSuma = new Map<string, { suma: number; n: number }>();
  const sesiones = new Map<string, SesionHecha>();
  const series = new Map<string, NonNullable<SesionHecha["ejercicios"][number]["hechas"]>>();

  for (const f of data) {
    let s = sesiones.get(f.sesion_id);
    if (!s) {
      s = { id: f.sesion_id, fecha: f.fecha ?? "", dia: f.dia, rpe: f.rpe_sesion === null ? null : Number(f.rpe_sesion), ejercicios: [] };
      sesiones.set(f.sesion_id, s);
    }
    if (!f.ejercicio_id || f.numero_serie === null) continue;
    nombres.set(f.ejercicio_id, f.ejercicio ?? "Ejercicio");
    grupos.set(f.ejercicio_id, { principales: f.grupos_principales ?? [], secundarios: f.grupos_secundarios ?? [] });
    const clave = `${f.sesion_id}:${f.ejercicio_id}`;
    const lista = series.get(clave) ?? [];
    lista.push({ pesoKg: f.peso_kg === null ? null : Number(f.peso_kg), reps: f.repeticiones, rpe: f.rpe === null ? null : Number(f.rpe) });
    series.set(clave, lista);
    if (f.rir !== null) {
      const r = rirSuma.get(clave) ?? { suma: 0, n: 0 };
      r.suma += Number(f.rir);
      r.n += 1;
      rirSuma.set(clave, r);
    }
  }

  // Mismo resumen por ejercicio que historialSesiones (mejor serie, 1RM, volumen).
  for (const [clave, hechas] of series) {
    const [sesionId, ejercicioId] = clave.split(":");
    let mejorPesoKg: number | null = null;
    let mejorReps: number | null = null;
    let mejor1RM: number | null = null;
    let volumenKg = 0;
    for (const h of hechas) {
      if (h.pesoKg !== null && h.reps) volumenKg += h.pesoKg * h.reps;
      if (h.pesoKg !== null && (mejorPesoKg === null || h.pesoKg > mejorPesoKg || (h.pesoKg === mejorPesoKg && (h.reps ?? 0) > (mejorReps ?? 0)))) {
        mejorPesoKg = h.pesoKg;
        mejorReps = h.reps;
      }
      const rm = h.pesoKg !== null && h.reps ? estimar1RM(h.pesoKg, h.reps) : null;
      if (rm !== null && (mejor1RM === null || rm > mejor1RM)) mejor1RM = rm;
    }
    sesiones.get(sesionId)!.ejercicios.push({ ejercicioId, series: hechas.length, mejorPesoKg, mejorReps, unoRM: mejor1RM, volumenKg, hechas });
  }

  const rir = new Map([...rirSuma].map(([k, r]) => [k, Math.round((r.suma / r.n) * 10) / 10]));
  return { sesiones: [...sesiones.values()], nombres, grupos, rir };
}

/**
 * El progreso que ve el propio alumno (RPC `mi_progreso`, con su cuenta): entrenos por semana, semanas
 * seguidas entrenando, cada ejercicio con su fuerza estimada y su peso corporal. null si no es suyo.
 */
export async function miProgreso(supabase: Supabase, alumnoId: string) {
  const { data, error } = await supabase.rpc("mi_progreso", { p_alumno_id: alumnoId, p_limite: 200 });
  if (error || !data) return null;
  const { sesiones, nombres, rir } = armarHistorial(data.filas ?? []);
  const semanas = sesionesPorSemana(sesiones, 12);
  // Semanas seguidas con al menos un entreno, contando hacia atrás; la actual cuenta solo si ya entrenó.
  let racha = 0;
  for (let i = semanas.length - 1; i >= 0; i--) {
    if (semanas[i].valor > 0) racha++;
    else if (i < semanas.length - 1) break;
  }
  const hace30 = new Date(Date.now() - 30 * DIA_MS).toISOString();
  return {
    total: sesiones.length,
    ultimos30: sesiones.filter((s) => s.fecha && s.fecha >= hace30).length,
    racha,
    semanas,
    ejercicios: progresoPorEjercicio(sesiones, nombres, rir),
    peso: (data.peso ?? []).map((p) => ({ fecha: p.fecha, valor: Number(p.valor) })),
  };
}
