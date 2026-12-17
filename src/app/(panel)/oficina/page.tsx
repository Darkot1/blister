import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Esqueleto } from "@/components/ui/esqueleto";
/** Columnas sacadas del jsonb `resultado` (PostgREST las devuelve como texto). */
type FilaResumen = { id: string; alumno_id: string | null; pedido: string; creado_en: string; titulo: string | null; decision: string | null; alumno: string | null };
import { POR_PAGINA, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { obtenerContexto } from "@/lib/sesion";
import { Oficina } from "./oficina";

export const metadata: Metadata = { title: "Oficina" };
// Las juntas llaman a varios modelos seguidos: sus Server Actions necesitan más tiempo (ver PLAZO_JUNTA_MS).
export const maxDuration = 300;

export default function PaginaOficina({ searchParams }: PageProps<"/oficina">) {
  return (
    <>
      <Encabezado
        titulo="Oficina"
        miga="Entrenamiento"
      />
      <Suspense
        fallback={
          <div className="grid gap-4">
            <Esqueleto className="h-36" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
              <Esqueleto className="h-128" />
              <Esqueleto className="h-128" />
            </div>
          </div>
        }
      >
        <OficinaConAlumnos searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Los alumnos activos para el buscador de la junta (con su rutina, para distinguirlos) y las últimas juntas. */
async function OficinaConAlumnos({ searchParams }: { searchParams: PageProps<"/oficina">["searchParams"] }) {
  const { pagina: paginaParametro } = await searchParams;
  const { supabase } = await obtenerContexto();
  const [{ data: alumnos }, { data: rutinas }, juntas] = await Promise.all([
    // Selector de alumnos: tope de seguridad, como en el calendario.
    supabase.from("alumnos").select("id, nombres, apellidos").eq("estado", "activo").order("nombres").order("apellidos").limit(1000),
    // Solo el nombre de la rutina para distinguir alumnos: no hacen falta sus días ni sesiones.
    supabase.from("planes").select("alumno_id, nombre").eq("estado", "activo").limit(1000),
    // Solo el resumen de cada junta: el resultado completo (hasta 60 KB cada una) se pide al abrirla.
    consultarPagina(
      (desde, hasta) =>
        supabase
          .from("juntas")
          .select("id, alumno_id, pedido, creado_en, titulo:resultado->>titulo, decision:resultado->decision->>titulo, alumno:resultado->>alumno", { count: "exact" })
          .order("creado_en", { ascending: false })
          .order("id")
          .range(desde, hasta),
      paginaPedida(paginaParametro),
    ),
  ]);
  const rutinaDe = new Map((rutinas ?? []).map((p) => [p.alumno_id, p.nombre]));
  return (
    <Oficina
      alumnos={(alumnos ?? []).map((a) => ({
        id: a.id,
        nombre: `${a.nombres} ${a.apellidos}`.trim(),
        detalle: rutinaDe.get(a.id) ? `Rutina: ${rutinaDe.get(a.id)}` : undefined,
      }))}
      paginaHistorial={{ pagina: juntas.pagina, total: juntas.total, porPagina: POR_PAGINA }}
      historial={(juntas.filas as unknown as FilaResumen[]).map((j) => ({
        id: j.id,
        alumnoId: j.alumno_id,
        creadoEn: j.creado_en,
        titulo: j.decision || j.titulo || "Junta",
        alumno: j.alumno ?? "Tu caso",
        contexto: j.pedido,
      }))}
    />
  );
}
