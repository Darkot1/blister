import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClipboardList } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { EnlaceBoton } from "@/components/ui/boton";
import { EsqueletoLista } from "@/components/ui/esqueleto";
import { conParametros } from "@/components/ui/paginacion";
import { Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { planesActivos } from "@/lib/entrenamiento/planes";
import {
  alumnosConUltimaSesion,
  contarSesiones, sesionesEnCurso
} from "@/lib/entrenamiento/sesiones";
import { obtenerContexto } from "@/lib/sesion";
import { esId, normalizar } from "@/lib/texto";
import { type Alumno, TOPE_ALUMNOS, VISTAS, type Vista } from "./parametros";
import { HistorialAlumno } from "./historial-alumno";
import { Buscador } from "./buscador";
import { EntrenandoAhora } from "./entrenando-ahora";
import { ListaEmpezar } from "./lista-empezar";
import { ListaPorDia } from "./lista-por-dia";

export const metadata: Metadata = { title: "Sesiones" };

export default function PaginaSesiones({ searchParams }: PageProps<"/sesiones">) {
  return (
    <Suspense fallback={<EsqueletoLista filas={8} />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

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
