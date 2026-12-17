import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarPlus, ClipboardList, Pencil } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { EnlaceBoton } from "@/components/ui/boton";
import { Avatar } from "@/components/ui/avatar";
import { CambiarFoto } from "@/components/comunes/cambiar-foto";
import { firmarFotosPerfil } from "@/lib/alumno/fotos-perfil";
import { conParametros, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { InsigniaEstado } from "@/components/ui/insignia-estado";
import { Esqueleto, EsqueletoLista } from "@/components/ui/esqueleto";
import { obtenerContexto } from "@/lib/sesion";
import { enlaceSubidaFotoAlumno, guardarFotoAlumno, quitarFotoAlumno } from "../acciones";
import { ZonaArchivo } from "./archivar";
import { Mediciones } from "./mediciones";
import { NotasAlumno } from "./notas";
import { ResumenAlumno } from "./resumen";
import { ContactoOculto } from "./contacto";
import { FotosProgreso } from "./fotos";
import { PlanAlumno } from "./plan";
import { CondicionesAlumno } from "./condiciones";
import { AccesoApp } from "./acceso-app";
import { FichaIngreso } from "./ficha-ingreso";
import { LoQueCuenta } from "./lo-que-cuenta";
import { CuotasAlumno } from "./cuotas";
import { SiguienteCarga } from "./siguiente-carga";

export const metadata: Metadata = { title: "Alumno" };

export default function PaginaAlumno({ params, searchParams }: PageProps<"/alumnos/[id]">) {
  return (
    <Suspense fallback={<CargandoPerfil />}>
      <PerfilAlumno params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function CargandoPerfil() {
  return (
    <div className="space-y-4" role="status" aria-label="Cargando alumno">
      <Esqueleto className="h-20 w-80" />
      <Esqueleto className="h-36 w-full" />
      <EsqueletoLista filas={3} />
    </div>
  );
}

/** Mediciones que muestra la ficha; el historial completo está en Progreso. */
const MEDICIONES_RECIENTES = 20;

async function PerfilAlumno({
  params,
  searchParams,
}: {
  params: PageProps<"/alumnos/[id]">["params"];
  searchParams: PageProps<"/alumnos/[id]">["searchParams"];
}) {
  const [{ id }, parametros] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase } = await obtenerContexto();
  const [
    { data: alumno },
    { data: mediciones, count: totalMediciones },
    { data: primerPeso },
    { filas: notas, total: totalNotas, pagina: paginaNotas },
    { data: objetivo },
    { count: sesiones },
  ] = await Promise.all([
    supabase.from("alumnos").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("mediciones")
      .select("*", { count: "exact" })
      .eq("alumno_id", id)
      .order("medido_en", { ascending: false })
      .limit(MEDICIONES_RECIENTES),
    // El peso de partida, aunque quede fuera de las recientes.
    supabase
      .from("mediciones")
      .select("peso_kg")
      .eq("alumno_id", id)
      .not("peso_kg", "is", null)
      .order("medido_en", { ascending: true })
      .limit(1)
      .maybeSingle(),
    // Paginadas aparte (`?notas=`) para no mover las fotos.
    consultarPagina(
      (desde, hasta) =>
        supabase
          .from("notas_alumno")
          .select("id, contenido, creado_en, autor_id", { count: "exact" })
          .eq("alumno_id", id)
          .is("archivado_en", null)
          .order("creado_en", { ascending: false })
          .order("id")
          .range(desde, hasta),
      paginaPedida(parametros.notas),
    ),
    supabase
      .from("objetivos_alumno")
      .select("tipo, nombre, fecha_meta")
      .eq("alumno_id", id)
      .eq("es_principal", true)
      .eq("estado", "activo")
      .maybeSingle(),
    supabase.from("sesiones").select("id", { count: "exact", head: true }).eq("alumno_id", id),
  ]);

  // RLS devuelve vacío si el alumno no es de tu espacio: se trata igual que inexistente.
  if (!alumno) notFound();

  const autores = new Map<string, string>();
  const idsAutores = [...new Set(notas.map((n) => n.autor_id))];
  if (idsAutores.length) {
    const { data: perfiles } = await supabase.from("perfiles").select("id, nombres").in("id", idsAutores);
    for (const p of perfiles ?? []) autores.set(p.id, p.nombres);
  }

  const historial = mediciones ?? [];
  const conPeso = historial.filter((m) => m.peso_kg !== null);
  const pesoActual = conPeso[0]?.peso_kg ?? null;
  const pesoInicial = primerPeso?.peso_kg ?? conPeso.at(-1)?.peso_kg ?? null;
  const cambioPeso = pesoActual !== null && pesoInicial !== null && (totalMediciones ?? 0) > 1 ? pesoActual - pesoInicial : null;
  // Enlaces de las listas paginadas: cada una conserva la página de la otra.
  const urlFicha = (cambios: { notas?: number; fotos?: number }) =>
    `${conParametros(`/alumnos/${id}`, {
      notas: (cambios.notas ?? paginaNotas) > 1 ? (cambios.notas ?? paginaNotas) : undefined,
      fotos: (cambios.fotos ?? paginaPedida(parametros.fotos)) > 1 ? (cambios.fotos ?? paginaPedida(parametros.fotos)) : undefined,
    })}${cambios.fotos ? "#fotos" : cambios.notas ? "#notas" : ""}`;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const archivado = alumno.estado === "archivado";
  const foto = alumno.foto_url ? (await firmarFotosPerfil(supabase, [alumno.foto_url])).get(alumno.foto_url) : null;

  return (
    <>
      <Encabezado
        volver={{ href: "/alumnos", texto: "Alumnos" }}
        figura={
          <CambiarFoto
            de={`la foto de ${alumno.nombres}`}
            hayFoto={Boolean(alumno.foto_url)}
            camara="environment"
            pedirEnlace={enlaceSubidaFotoAlumno.bind(null, alumno.id)}
            guardar={guardarFotoAlumno.bind(null, alumno.id)}
            quitar={quitarFotoAlumno.bind(null, alumno.id)}
          >
            <Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="xl" foto={foto} />
          </CambiarFoto>
        }
        titulo={`${alumno.nombres} ${alumno.apellidos}`}
        descripcion={
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <InsigniaEstado estado={alumno.estado} />
            {alumno.telefono && <ContactoOculto alumnoId={alumno.id} campo="telefono" />}
            {alumno.correo && <ContactoOculto alumnoId={alumno.id} campo="correo" />}
          </span>
        }
        acciones={
          <>
            {(sesiones ?? 0) > 0 && (
              <EnlaceBoton href={`/sesiones?alumno=${alumno.id}`} variante="secundario">
                <ClipboardList aria-hidden className="size-4" /> Sesiones
                <span className="cifra text-xs text-tenue">{sesiones}</span>
              </EnlaceBoton>
            )}
            {!archivado && (
              <EnlaceBoton href={`/calendario?alumno=${alumno.id}`}>
                <CalendarPlus aria-hidden className="size-4" /> Agendar
              </EnlaceBoton>
            )}
            {/* Agendar es lo frecuente; editar sus datos, ocasional. */}
            <EnlaceBoton href={`/alumnos/${alumno.id}/editar`} variante="secundario">
              <Pencil aria-hidden className="size-4" /> Editar
            </EnlaceBoton>
          </>
        }
      />

      <ResumenAlumno
        fechaNacimiento={alumno.fecha_nacimiento}
        fechaInicio={alumno.fecha_inicio}
        conPeso={conPeso}
        cambioPeso={cambioPeso}
        objetivo={objetivo}
        archivado={archivado}
      />

      {/* La ficha de ingreso (cuestionario de salud y autorizaciones) va primero: sin ella no se sabe si puede entrenar. */}
      {!archivado && (
        <Suspense fallback={<Esqueleto className="mb-4 h-28 w-full" />}>
          <FichaIngreso supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} recienAgregado={parametros.nuevo === "1"} />
        </Suspense>
      )}

      {/* Lesiones antes que el plan: es lo primero que hay que tener presente al entrenarlo. */}
      <Suspense fallback={<Esqueleto className="mb-4 h-32 w-full" />}>
        <CondicionesAlumno supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} />
      </Suspense>

      {!archivado && (
        <Suspense fallback={<Esqueleto className="mb-4 h-16 w-full" />}>
          <AccesoApp supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} usuarioId={alumno.usuario_id} />
        </Suspense>
      )}

      <Suspense fallback={<Esqueleto className="mb-4 h-24 w-full" />}>
        <CuotasAlumno supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} archivado={archivado} />
      </Suspense>
      <Suspense fallback={<Esqueleto className="mb-4 h-48 w-full" />}>
        <PlanAlumno supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} archivado={archivado} />
      </Suspense>

      {/* Qué peso proponer la próxima vez, según lo que hizo y cuánto le sobraba. */}
      <Suspense fallback={null}>
        <SiguienteCarga supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} archivado={archivado} />
      </Suspense>

      {/* Lo que el alumno apunta desde su app: revisión semanal y entrenos registrados por él. */}
      <Suspense fallback={<Esqueleto className="mb-4 h-32 w-full" />}>
        <LoQueCuenta supabase={supabase} alumnoId={alumno.id} nombre={alumno.nombres} conectado={Boolean(alumno.usuario_id)} />
      </Suspense>

      <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Mediciones alumnoId={alumno.id} historial={historial} total={totalMediciones ?? 0} archivado={archivado} hoy={hoy} />

        <NotasAlumno
          alumnoId={alumno.id}
          notas={notas}
          total={totalNotas}
          pagina={paginaNotas}
          autores={autores}
          href={(n) => urlFicha({ notas: n })}
        />
      </div>

      <Suspense fallback={<Esqueleto className="mt-4 h-40 w-full" />}>
        <FotosProgreso
          supabase={supabase}
          alumnoId={alumno.id}
          nombre={alumno.nombres}
          pagina={paginaPedida(parametros.fotos)}
          href={(n) => urlFicha({ fotos: n })}
        />
      </Suspense>

      <ZonaArchivo alumnoId={alumno.id} nombre={alumno.nombres} archivado={archivado} />
    </>
  );
}
