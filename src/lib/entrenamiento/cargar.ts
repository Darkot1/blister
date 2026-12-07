import "server-only";
import type { Contexto } from "@/lib/sesion";
import type { BloqueFila, PrescripcionFila } from "@/lib/supabase/tipos-bd";
import type { Rol } from "@/lib/ejercicios/ranking";
import { todasLasFilas } from "@/lib/supabase/paginar";

type Supabase = Contexto["supabase"];

export type EjercicioCatalogo = { id: string; nombre: string; tipo: string; dificultad: string | null; activo: boolean };

export type Catalogo = {
  ejercicios: EjercicioCatalogo[];
  relaciones: { ejercicioId: string; slug: string; rol: Rol }[];
  musculos: { slug: string; nombre: string }[];
  /** Material del catálogo, el más usado primero. */
  equipamiento: { slug: string; nombre: string }[];
  /** Slugs de material por ejercicio. */
  equipoDe: Record<string, string[]>;
};

/** Ejercicios utilizables (globales y propios), sus músculos, su material y los catálogos de músculos y material. */
export async function cargarCatalogo(supabase: Supabase): Promise<Catalogo> {
  const [{ data: ejercicios }, { data: relaciones }, { data: musculos }, { data: equipos }, { data: equipamiento }] = await Promise.all([
    todasLasFilas((desde, hasta) =>
      supabase.from("ejercicios").select("id, nombre, tipo, dificultad, estado").order("nombre").order("id").range(desde, hasta),
    ),
    todasLasFilas((desde, hasta) =>
      supabase.from("ejercicios_musculos").select("ejercicio_id, musculo_id, rol").order("ejercicio_id").order("musculo_id").range(desde, hasta),
    ),
    supabase.from("musculos").select("id, slug, nombre").order("orden"),
    todasLasFilas((desde, hasta) =>
      supabase
        .from("ejercicios_equipamiento")
        .select("ejercicio_id, equipamiento_id")
        .order("ejercicio_id")
        .order("equipamiento_id")
        .range(desde, hasta),
    ),
    supabase.from("equipamiento").select("id, slug, nombre").order("nombre"),
  ]);
  const slugDe = new Map((musculos ?? []).map((m) => [m.id, m.slug]));
  const { equipoDe, materiales } = agruparEquipo(equipos, equipamiento ?? []);
  return {
    ejercicios: (ejercicios ?? []).map(({ estado, ...e }) => ({ ...e, activo: estado === "activo" })),
    relaciones: (relaciones ?? []).flatMap((r) => {
      const slug = slugDe.get(r.musculo_id);
      return slug ? [{ ejercicioId: r.ejercicio_id, slug, rol: r.rol as Rol }] : [];
    }),
    musculos: (musculos ?? []).map(({ slug, nombre }) => ({ slug, nombre })),
    equipamiento: materiales,
    equipoDe: Object.fromEntries(equipoDe),
  };
}

/** Material por ejercicio (slugs) y el catálogo de material ordenado por uso, sin el que nadie usa. */
export function agruparEquipo(
  relaciones: { ejercicio_id: string; equipamiento_id: string }[],
  equipamiento: { id: string; slug: string; nombre: string }[],
) {
  const slugDe = new Map(equipamiento.map((e) => [e.id, e.slug]));
  const equipoDe = new Map<string, string[]>();
  const usos = new Map<string, number>();
  for (const r of relaciones) {
    const slug = slugDe.get(r.equipamiento_id);
    if (!slug) continue;
    equipoDe.set(r.ejercicio_id, [...(equipoDe.get(r.ejercicio_id) ?? []), slug]);
    usos.set(slug, (usos.get(slug) ?? 0) + 1);
  }
  const materiales = equipamiento
    .filter((e) => usos.has(e.slug))
    .sort((a, b) => (usos.get(b.slug) ?? 0) - (usos.get(a.slug) ?? 0) || a.nombre.localeCompare(b.nombre, "es"))
    .map(({ slug, nombre }) => ({ slug, nombre }));
  return { equipoDe, materiales };
}

export type BloqueArbol = BloqueFila & { ejercicios: PrescripcionFila[] };
export type DiaArbol = { id: string; nombre: string; descripcion: string | null; bloques: BloqueArbol[] };

function armar(
  dias: { id: string; nombre: string; descripcion: string | null }[],
  bloques: (BloqueFila & { dia_id: string })[],
  ejercicios: (PrescripcionFila & { bloque_id: string })[],
): DiaArbol[] {
  const porBloque = Map.groupBy([...ejercicios].sort((a, b) => a.orden - b.orden), (e) => e.bloque_id);
  const porDia = Map.groupBy([...bloques].sort((a, b) => a.orden - b.orden), (b) => b.dia_id);
  return dias.map((d) => ({
    id: d.id,
    nombre: d.nombre,
    descripcion: d.descripcion,
    bloques: (porDia.get(d.id) ?? []).map((b) => ({ ...b, ejercicios: porBloque.get(b.id) ?? [] })),
  }));
}

const COLUMNAS_PRESCRIPCION =
  "id, ejercicio_id, orden, series, repeticiones, peso, unidad_peso, descanso_segundos, tempo, rir, rpe, notas";

/** Rutina (plantilla) con días, bloques y ejercicios. `null` si no existe o no es de la organización. */
export async function cargarPlantilla(supabase: Supabase, id: string) {
  const { data: plantilla } = await supabase
    .from("plantillas")
    .select("id, nombre, descripcion, tipo_objetivo, estado, actualizado_en")
    .eq("id", id)
    .maybeSingle();
  if (!plantilla) return null;

  const { data: dias } = await supabase
    .from("plantilla_dias")
    .select("id, nombre, descripcion, orden")
    .eq("plantilla_id", id)
    .order("orden");
  const diaIds = (dias ?? []).map((d) => d.id);
  const { data: bloques } = diaIds.length
    ? await supabase.from("plantilla_bloques").select("*").in("plantilla_dia_id", diaIds)
    : { data: [] };
  const bloqueIds = (bloques ?? []).map((b) => b.id);
  const { data: ejercicios } = bloqueIds.length
    ? await supabase.from("plantilla_ejercicios").select(`${COLUMNAS_PRESCRIPCION}, plantilla_bloque_id` as const).in("plantilla_bloque_id", bloqueIds)
    : { data: [] };

  return {
    ...plantilla,
    dias: armar(
      dias ?? [],
      (bloques ?? []).map(({ plantilla_dia_id, ...b }) => ({ ...b, dia_id: plantilla_dia_id })),
      (ejercicios ?? []).map(({ plantilla_bloque_id, ...e }) => ({ ...e, bloque_id: plantilla_bloque_id })),
    ),
  };
}

/** Plan de un alumno con días, bloques y ejercicios. `null` si no existe o no es de la organización. */
export async function cargarPlan(supabase: Supabase, id: string) {
  const { data: plan } = await supabase.from("planes").select("*").eq("id", id).maybeSingle();
  if (!plan) return null;

  const { data: dias } = await supabase
    .from("plan_dias")
    .select("id, nombre, descripcion, orden")
    .eq("plan_id", id)
    .order("orden");
  const diaIds = (dias ?? []).map((d) => d.id);
  const { data: bloques } = diaIds.length
    ? await supabase.from("plan_bloques").select("*").in("plan_dia_id", diaIds)
    : { data: [] };
  const bloqueIds = (bloques ?? []).map((b) => b.id);
  const { data: ejercicios } = bloqueIds.length
    ? await supabase.from("plan_ejercicios").select(`${COLUMNAS_PRESCRIPCION}, plan_bloque_id` as const).in("plan_bloque_id", bloqueIds)
    : { data: [] };

  return {
    ...plan,
    dias: armar(
      dias ?? [],
      (bloques ?? []).map(({ plan_dia_id, ...b }) => ({ ...b, dia_id: plan_dia_id })),
      (ejercicios ?? []).map(({ plan_bloque_id, ...e }) => ({ ...e, bloque_id: plan_bloque_id })),
    ),
  };
}
