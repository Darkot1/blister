import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, ClipboardList, ListChecks, Plus } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { Esqueleto, EsqueletoLista } from "@/components/ui/esqueleto";
import { CabeceraTarjeta, Lista, Tarjeta, Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { POR_PAGINA, Paginacion, conParametros, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { ETIQUETA_TIPO_OBJETIVO, fechaCorta } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { InsigniaPlan } from "./componentes";

export const metadata: Metadata = { title: "Rutinas y planes" };

type Busqueda = PageProps<"/entrenamiento">["searchParams"];

export default function PaginaEntrenamiento({ searchParams }: PageProps<"/entrenamiento">) {
  return (
    <>
      <Encabezado
        titulo="Rutinas y planes"
        miga="Entrenamiento"
        descripcion="Arma una rutina una vez y asígnala a los alumnos que la necesiten."
        acciones={
          <EnlaceBoton href="/entrenamiento/rutinas/nueva">
            <Plus aria-hidden className="size-4" /> Nueva rutina
          </EnlaceBoton>
        }
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Suspense fallback={<CargandoRutinas />}>
          <Rutinas searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<EsqueletoLista filas={5} />}>
          <Planes searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

function CargandoRutinas() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Esqueleto key={i} className="h-44" />
      ))}
    </div>
  );
}

async function Rutinas({ searchParams }: { searchParams: Busqueda }) {
  const parametros = await searchParams;
  const archivadas = parametros.ver === "archivadas";
  const { supabase } = await obtenerContexto();

  const { filas: rutinas, error, total, pagina } = await consultarPagina(
    (desde, hasta) =>
      supabase
        .from("plantillas")
        .select("id, nombre, tipo_objetivo, actualizado_en", { count: "exact" })
        .eq("estado", archivadas ? "archivado" : "activo")
        .order("actualizado_en", { ascending: false })
        .order("id")
        .range(desde, hasta),
    paginaPedida(parametros.pagina),
  );
  // Días y alumnos con plan: solo de las rutinas de esta página.
  const ids = rutinas.map((r) => r.id);
  const [{ data: dias }, { data: asignaciones }] = ids.length
    ? await Promise.all([
        supabase.from("plantilla_dias").select("plantilla_id, nombre").in("plantilla_id", ids).order("orden"),
        supabase.from("planes").select("plantilla_origen_id, alumno_id").in("plantilla_origen_id", ids).in("estado", ["activo", "borrador"]),
      ])
    : [{ data: [] }, { data: [] }];

  const diasDe = Map.groupBy(dias ?? [], (d) => d.plantilla_id);
  const alumnosDe = new Map<string, Set<string>>();
  for (const a of asignaciones ?? []) {
    if (!a.plantilla_origen_id) continue;
    alumnosDe.set(a.plantilla_origen_id, (alumnosDe.get(a.plantilla_origen_id) ?? new Set()).add(a.alumno_id));
  }

  return (
    <section aria-labelledby="titulo-rutinas" className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-rutinas" className="flex items-baseline gap-2">
          <span className="titulo-display text-[1.75rem] leading-none">{archivadas ? "Archivadas" : "Rutinas"}</span>
          <span className="cifra text-sm text-tenue">{total}</span>
        </h2>
        <nav aria-label="Filtrar rutinas" className={claseSegmentado}>
          <Link href="/entrenamiento" scroll={false} aria-current={!archivadas ? "true" : undefined} className={`${claseSegmento(!archivadas)} inline-flex items-center`}>
            Activas
          </Link>
          <Link
            href="/entrenamiento?ver=archivadas"
            scroll={false}
            aria-current={archivadas ? "true" : undefined}
            className={`${claseSegmento(archivadas)} inline-flex items-center`}
          >
            Archivadas
          </Link>
        </nav>
      </div>

      {error ? (
        <p className="text-peligro">No se pudieron cargar las rutinas. Recarga la página.</p>
      ) : !ids.length ? (
        archivadas ? (
          <Vacio icono={<ListChecks aria-hidden className="size-5" />} titulo="No hay rutinas archivadas" texto="Las rutinas que archives aparecerán aquí y podrás restaurarlas." />
        ) : (
          <Vacio
            icono={<ListChecks aria-hidden className="size-5" />}
            titulo="Aún no tienes rutinas"
            texto="Elige ejercicios por nombre o por músculo, ajusta series y repeticiones, y guárdala para asignarla a tus alumnos."
            accion={
              <EnlaceBoton href="/entrenamiento/rutinas/nueva">
                <Plus aria-hidden className="size-4" /> Crear la primera rutina
              </EnlaceBoton>
            }
          />
        )
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rutinas.map((r) => {
            const susDias = diasDe.get(r.id) ?? [];
            const alumnos = alumnosDe.get(r.id)?.size ?? 0;
            const visibles = susDias.slice(0, 4);
            return (
              <li key={r.id}>
                <Link
                  href={`/entrenamiento/rutinas/${r.id}`}
                  className="group flex h-full flex-col rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea transition-[box-shadow,background-color] duration-150 hover:ring-linea-fuerte"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-2">
                    <span className="etiqueta">{r.tipo_objetivo ? ETIQUETA_TIPO_OBJETIVO[r.tipo_objetivo] : "Sin objetivo"}</span>
                    <span className="cifra text-xs text-tenue">
                      {susDias.length} {susDias.length === 1 ? "día" : "días"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3 px-4 pt-3">
                    <p className="titulo-display min-w-0 text-[1.625rem] leading-[0.95] break-words">{r.nombre}</p>
                    <ArrowUpRight
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-tenue transition-[color,transform] duration-150 ease-salida group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-tinta"
                    />
                  </div>
                  {visibles.length > 0 && (
                    <ol className="mt-3 min-w-0 px-4 text-sm">
                      {visibles.map((d, i) => (
                        <li key={i} className="flex items-baseline gap-2.5 border-t border-dashed border-linea py-1 first:border-t-0">
                          <span className="cifra w-5 shrink-0 text-xs text-tenue">D{i + 1}</span>
                          <span className="min-w-0 truncate text-grafito">{d.nombre}</span>
                        </li>
                      ))}
                      {susDias.length > visibles.length && (
                        <li className="cifra border-t border-dashed border-linea py-1 pl-7.5 text-xs text-tenue">+{susDias.length - visibles.length} más</li>
                      )}
                    </ol>
                  )}
                  <p className="mt-auto flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 text-xs text-tenue">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden className={`size-1.5 ${alumnos ? "bg-exito" : "bg-tenue/50"}`} />
                      {alumnos ? `${alumnos} ${alumnos === 1 ? "alumno" : "alumnos"} con plan` : "Sin asignar"}
                    </span>
                    <span className="cifra">{fechaCorta(r.actualizado_en)}</span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {total > POR_PAGINA && (
        <Tarjeta className="mt-4 overflow-hidden [&>nav]:border-t-0">
          <Paginacion
            pagina={pagina}
            total={total}
            porPagina={POR_PAGINA}
            href={(n) => conParametros("/entrenamiento", { ver: archivadas ? "archivadas" : undefined, planes: parametros.planes as string | undefined, pagina: n })}
          />
        </Tarjeta>
      )}
    </section>
  );
}

/** Planes en curso: los activos y los asignados que aún no se activan. */
async function Planes({ searchParams }: { searchParams: Busqueda }) {
  const parametros = await searchParams;
  const { supabase } = await obtenerContexto();
  // Paginada aparte (`?planes=`): crece con los alumnos y no debe mover la página de rutinas.
  const { filas: planes, total, pagina } = await consultarPagina(
    (desde, hasta) =>
      supabase
        .from("planes")
        .select("id, nombre, alumno_id, estado, fecha_inicio", { count: "exact" })
        .in("estado", ["activo", "borrador"])
        .order("estado")
        .order("fecha_inicio", { ascending: false })
        .order("id")
        .range(desde, hasta),
    paginaPedida(parametros.planes),
  );
  const alumnoIds = [...new Set(planes.map((p) => p.alumno_id))];
  const { data: alumnos } = alumnoIds.length
    ? await supabase.from("alumnos").select("id, nombres, apellidos").in("id", alumnoIds)
    : { data: [] };
  const alumnoDe = new Map((alumnos ?? []).map((a) => [a.id, a]));

  return (
    <section aria-labelledby="titulo-planes" className="lg:sticky lg:top-8">
      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta id="titulo-planes" titulo={`Planes en curso · ${total}`} />
        {!planes.length ? (
          <div className="trama m-3 flex flex-col items-center rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 px-6 py-8 text-center">
            <ClipboardList aria-hidden className="mb-2 size-5 text-tenue" />
            <p className="max-w-60 text-sm text-tenue">Abre una rutina y usa «Asignar a alumno» para crear su plan.</p>
          </div>
        ) : (
          <Lista>
            {planes.map((p) => {
              const alumno = alumnoDe.get(p.alumno_id);
              return (
                <li key={p.id}>
                  <Link href={`/entrenamiento/planes/${p.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40">
                    {alumno && <Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="sm" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {alumno ? `${alumno.nombres} ${alumno.apellidos}` : "Alumno"}
                      </span>
                      <span className="block truncate text-xs text-tenue">
                        {p.nombre} · desde <span className="cifra">{fechaCorta(p.fecha_inicio)}</span>
                      </span>
                    </span>
                    <InsigniaPlan estado={p.estado} />
                  </Link>
                </li>
              );
            })}
          </Lista>
        )}
        {total > POR_PAGINA && (
          <Paginacion
            pagina={pagina}
            total={total}
            porPagina={POR_PAGINA}
            href={(n) => conParametros("/entrenamiento", { ver: parametros.ver as string | undefined, pagina: parametros.pagina as string | undefined, planes: n > 1 ? n : undefined })}
          />
        )}
      </Tarjeta>
    </section>
  );
}
