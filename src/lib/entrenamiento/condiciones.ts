import "server-only";
import type { Contexto } from "@/lib/sesion";
import type { CondicionFila } from "@/lib/supabase/tipos-bd";
import { etiquetaCondicion, nivelDe, type CondicionAviso } from "@/lib/condiciones";

type Supabase = Contexto["supabase"];

export type Zona = { id: string; slug: string; nombre: string };

/** Regiones y articulaciones, con los músculos (slugs) que cada una abarca. */
export type ZonasCorporales = {
  regiones: Zona[];
  articulaciones: Zona[];
  musculosRegion: Map<string, string[]>;
  musculosArticulacion: Map<string, string[]>;
};

/**
 * Catálogo de zonas para las condiciones. La región llega a sus músculos por los grupos musculares;
 * la articulación, por `articulaciones_musculos` (los músculos que la cruzan son de varias regiones).
 * Los músculos los filtra la RLS: globales y los propios de la organización.
 */
export async function cargarZonas(supabase: Supabase): Promise<ZonasCorporales> {
  const [{ data: regiones }, { data: articulaciones }, { data: grupos }, { data: musculos }, { data: cruces }] = await Promise.all([
    supabase.from("regiones_corporales").select("id, slug, nombre").order("orden"),
    supabase.from("articulaciones").select("id, slug, nombre").order("orden"),
    supabase.from("grupos_musculares").select("id, region_corporal_id"),
    supabase.from("musculos").select("id, slug, grupo_muscular_id"),
    supabase.from("articulaciones_musculos").select("articulacion_id, musculo_id"),
  ]);
  const regionDeGrupo = new Map((grupos ?? []).map((g) => [g.id, g.region_corporal_id]));
  const slugDe = new Map((musculos ?? []).map((m) => [m.id, m.slug]));

  const musculosRegion = new Map<string, string[]>();
  for (const m of musculos ?? []) {
    const region = regionDeGrupo.get(m.grupo_muscular_id);
    if (region) musculosRegion.set(region, [...(musculosRegion.get(region) ?? []), m.slug]);
  }
  const musculosArticulacion = new Map<string, string[]>();
  for (const c of cruces ?? []) {
    const slug = slugDe.get(c.musculo_id);
    if (slug) musculosArticulacion.set(c.articulacion_id, [...(musculosArticulacion.get(c.articulacion_id) ?? []), slug]);
  }
  return { regiones: regiones ?? [], articulaciones: articulaciones ?? [], musculosRegion, musculosArticulacion };
}

/** Nombre de la zona de una condición y los músculos que abarca. La articulación manda si hay ambas. */
export function zonaDe(c: Pick<CondicionFila, "region_corporal_id" | "articulacion_id">, zonas: ZonasCorporales) {
  if (c.articulacion_id) {
    const a = zonas.articulaciones.find((z) => z.id === c.articulacion_id);
    if (a) return { tipo: "articulacion" as const, ...a, musculos: zonas.musculosArticulacion.get(a.id) ?? [] };
  }
  if (c.region_corporal_id) {
    const r = zonas.regiones.find((z) => z.id === c.region_corporal_id);
    if (r) return { tipo: "region" as const, ...r, musculos: zonas.musculosRegion.get(r.id) ?? [] };
  }
  return null;
}

/**
 * Condiciones activas resumidas para avisar al prescribir. Con `alumnoId`, las de ese alumno; sin él,
 * las de todos los alumnos de la organización (la RLS no deja ver otras), para el diálogo de asignar.
 */
export async function cargarAvisosCondiciones(supabase: Supabase, alumnoId?: string): Promise<CondicionAviso[]> {
  let consulta = supabase
    .from("condiciones_alumno")
    .select("id, alumno_id, tipo, descripcion, severidad, region_corporal_id, articulacion_id")
    .eq("estado", "activo")
    .order("creado_en")
    .limit(2000);
  if (alumnoId) consulta = consulta.eq("alumno_id", alumnoId);
  const [{ data: condiciones }, zonas] = await Promise.all([consulta, cargarZonas(supabase)]);

  return (condiciones ?? []).map((c) => {
    const zona = zonaDe(c, zonas);
    return {
      id: c.id,
      alumnoId: c.alumno_id,
      etiqueta: etiquetaCondicion(c.tipo, zona?.nombre ?? null),
      descripcion: c.descripcion,
      nivel: nivelDe(c.severidad),
      musculos: zona?.musculos ?? [],
    };
  });
}

/** Músculos (slugs, cualquier rol) de unos ejercicios y el nombre de cada músculo, para avisar fuera del constructor. */
export async function musculosDeEjercicios(supabase: Supabase, ejercicioIds: string[]) {
  if (!ejercicioIds.length) return { porEjercicio: new Map<string, string[]>(), nombre: new Map<string, string>() };
  const [{ data: relaciones }, { data: musculos }] = await Promise.all([
    supabase.from("ejercicios_musculos").select("ejercicio_id, musculo_id").in("ejercicio_id", ejercicioIds),
    supabase.from("musculos").select("id, slug, nombre"),
  ]);
  const slugDe = new Map((musculos ?? []).map((m) => [m.id, m.slug]));
  const porEjercicio = new Map<string, string[]>();
  for (const r of relaciones ?? []) {
    const slug = slugDe.get(r.musculo_id);
    if (slug) porEjercicio.set(r.ejercicio_id, [...(porEjercicio.get(r.ejercicio_id) ?? []), slug]);
  }
  return { porEjercicio, nombre: new Map((musculos ?? []).map((m) => [m.slug, m.nombre])) };
}
