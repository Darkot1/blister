import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, ClipboardList, Pencil } from "lucide-react";
import { Encabezado } from "@/components/app/encabezado";
import { LineaTendencia } from "@/components/datos/linea-tendencia";
import { EnlaceBoton } from "@/components/ui/boton";
import { Avatar } from "@/components/ui/avatar";
import {
  POR_PAGINA,
  Paginacion,
  conParametros,
  consultarPagina,
  paginaPedida,
} from "@/components/ui/paginacion";
import { InsigniaEstado } from "@/components/ui/insignia-estado";
import {
  CabeceraTarjeta,
  Lista,
  Tarjeta,
  Vacio,
} from "@/components/ui/tarjeta";
import { Esqueleto, EsqueletoLista } from "@/components/ui/esqueleto";
import { obtenerContexto } from "@/lib/sesion";
import {
  ETIQUETA_TIPO_OBJETIVO,
  edad,
  fechaCorta,
  fechaHora,
  numero,
} from "@/lib/formato";
import type { MedicionFila } from "@/lib/supabase/tipos-bd";
import {
  agregarNota,
  cambiarEstadoAlumno,
  eliminarAlumno,
  registrarMedicion,
} from "../acciones";
import {
  BotonCambioEstado,
  FormularioMedicion,
  FormularioNota,
} from "./componentes";
import { ContactoOculto } from "./contacto";
import { CuotasAlumno } from "./cuotas";
import { FotosProgreso } from "./fotos";
import { PlanAlumno } from "./plan";
import { CondicionesAlumno } from "./condiciones";
import { AccesoApp } from "./acceso-app";
import { FichaIngreso } from "./ficha-ingreso";
import { EliminarAlumno } from "./eliminar-alumno";
import { LoQueCuenta } from "./lo-que-cuenta";

export const metadata: Metadata = { title: "Alumno" };

export default function PaginaAlumno({
  params,
  searchParams,
}: PageProps<"/alumnos/[id]">) {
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

const COLUMNAS: { clave: keyof MedicionFila; titulo: string }[] = [
  { clave: "peso_kg", titulo: "Peso (kg)" },
  { clave: "grasa_corporal_pct", titulo: "Grasa (%)" },
  { clave: "cintura_cm", titulo: "Cintura" },
  { clave: "cadera_cm", titulo: "Cadera" },
  { clave: "pecho_cm", titulo: "Pecho" },
  { clave: "brazo_izq_cm", titulo: "Brazo izq." },
  { clave: "brazo_der_cm", titulo: "Brazo der." },
  { clave: "muslo_izq_cm", titulo: "Muslo izq." },
  { clave: "muslo_der_cm", titulo: "Muslo der." },
  { clave: "estatura_cm", titulo: "Estatura" },
];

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
    supabase
      .from("sesiones")
      .select("id", { count: "exact", head: true })
      .eq("alumno_id", id),
  ]);

  // RLS devuelve vacío si el alumno no es de tu espacio: se trata igual que inexistente.
  if (!alumno) notFound();

  const autores = new Map<string, string>();
  const idsAutores = [...new Set(notas.map((n) => n.autor_id))];
  if (idsAutores.length) {
    const { data: perfiles } = await supabase
      .from("perfiles")
      .select("id, nombres")
      .in("id", idsAutores);
    for (const p of perfiles ?? []) autores.set(p.id, p.nombres);
  }

  const historial = mediciones ?? [];
  const conPeso = historial.filter((m) => m.peso_kg !== null);
  const pesoActual = conPeso[0]?.peso_kg ?? null;
  const pesoInicial = primerPeso?.peso_kg ?? conPeso.at(-1)?.peso_kg ?? null;
  const cambioPeso =
    pesoActual !== null && pesoInicial !== null && (totalMediciones ?? 0) > 1
      ? pesoActual - pesoInicial
      : null;
  // Enlaces de las listas paginadas: cada una conserva la página de la otra.
  const urlFicha = (cambios: { notas?: number; fotos?: number }) =>
    `${conParametros(`/alumnos/${id}`, {
      notas:
        (cambios.notas ?? paginaNotas) > 1
          ? (cambios.notas ?? paginaNotas)
          : undefined,
      fotos:
        (cambios.fotos ?? paginaPedida(parametros.fotos)) > 1
          ? (cambios.fotos ?? paginaPedida(parametros.fotos))
          : undefined,
    })}${cambios.fotos ? "#fotos" : cambios.notas ? "#notas" : ""}`;
  const anios = edad(alumno.fecha_nacimiento);
  const columnas = COLUMNAS.filter((c) =>
    historial.some((m) => m[c.clave] !== null),
  );
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
  }).format(new Date());
  const archivado = alumno.estado === "archivado";

  return (
    <>
      <Encabezado
        volver={{ href: "/alumnos", texto: "Alumnos" }}
        figura={
          <Avatar
            id={alumno.id}
            nombres={alumno.nombres}
            apellidos={alumno.apellidos}
            tamano="xl"
          />
        }
        titulo={`${alumno.nombres} ${alumno.apellidos}`}
        descripcion={
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <InsigniaEstado estado={alumno.estado} />
            {alumno.telefono && (
              <ContactoOculto alumnoId={alumno.id} campo="telefono" />
            )}
            {alumno.correo && (
              <ContactoOculto alumnoId={alumno.id} campo="correo" />
            )}
          </span>
        }
        acciones={
          <>
            {(sesiones ?? 0) > 0 && (
              <EnlaceBoton
                href={`/sesiones?alumno=${alumno.id}`}
                variante="secundario"
              >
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
            <EnlaceBoton
              href={`/alumnos/${alumno.id}/editar`}
              variante="secundario"
            >
              <Pencil aria-hidden className="size-4" /> Editar
            </EnlaceBoton>
          </>
        }
      />

      {/* Cifras clave: lo primero que el entrenador busca. El peso es la celda protagonista. */}
      <section
        aria-label="Resumen"
        className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <div className="col-span-2 flex flex-col rounded-[var(--radius-tarjeta)] bg-panel p-4 text-white lg:col-span-1">
          <p className="etiqueta text-white/50">Peso actual</p>
          <div className="mt-auto flex items-end justify-between gap-3 pt-5">
            <p className="leading-none">
              <span className="cifra-display text-5xl">
                {numero(pesoActual)}
              </span>
              {pesoActual !== null && (
                <span className="ml-1.5 font-mono text-xs text-white/55">
                  kg
                </span>
              )}
            </p>
            <LineaTendencia
              valores={[...conPeso].reverse().map((m) => m.peso_kg as number)}
              etiqueta={`Tendencia de peso en ${conPeso.length} mediciones`}
              className="text-white"
            />
          </div>
          <p className="mt-2 text-xs text-white/60">
            {cambioPeso !== null
              ? `${cambioPeso > 0 ? "+" : ""}${numero(cambioPeso)} kg desde la primera medición`
              : conPeso.length
                ? `Medido el ${fechaCorta(conPeso[0].medido_en)}`
                : "Sin mediciones"}
          </p>
        </div>
        <Cifra
          etiqueta="Edad"
          valor={anios !== null ? String(anios) : "—"}
          unidad={anios !== null ? "años" : undefined}
          detalle={
            alumno.fecha_nacimiento
              ? fechaCorta(alumno.fecha_nacimiento)
              : "Sin fecha de nacimiento"
          }
        />
        <Cifra
          etiqueta="Desde"
          valor={fechaCorta(alumno.fecha_inicio)}
          pequena
          detalle="Entrena contigo"
        />
        <Cifra
          etiqueta="Objetivo principal"
          valor={objetivo?.nombre ?? "Sin definir"}
          pequena
          className="col-span-2 lg:col-span-1"
          detalle={
            objetivo
              ? [
                  objetivo.nombre !== ETIQUETA_TIPO_OBJETIVO[objetivo.tipo]
                    ? ETIQUETA_TIPO_OBJETIVO[objetivo.tipo]
                    : null,
                  objetivo.fecha_meta
                    ? `Meta: ${fechaCorta(objetivo.fecha_meta)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined
              : archivado
                ? undefined
                : "Defínelo en Editar"
          }
        />
      </section>

      {/* La ficha de ingreso (cuestionario de salud y autorizaciones) va primero: sin ella no se sabe si puede entrenar. */}
      {!archivado && (
        <Suspense fallback={<Esqueleto className="mb-4 h-28 w-full" />}>
          <FichaIngreso
            supabase={supabase}
            alumnoId={alumno.id}
            nombre={alumno.nombres}
            recienAgregado={parametros.nuevo === "1"}
          />
        </Suspense>
      )}

      {/* Lesiones antes que el plan: es lo primero que hay que tener presente al entrenarlo. */}
      <Suspense fallback={<Esqueleto className="mb-4 h-32 w-full" />}>
        <CondicionesAlumno
          supabase={supabase}
          alumnoId={alumno.id}
          nombre={alumno.nombres}
        />
      </Suspense>

      {!archivado && (
        <Suspense fallback={<Esqueleto className="mb-4 h-16 w-full" />}>
          <AccesoApp
            supabase={supabase}
            alumnoId={alumno.id}
            nombre={alumno.nombres}
            usuarioId={alumno.usuario_id}
          />
        </Suspense>
      )}

      <Suspense fallback={<Esqueleto className="mb-4 h-24 w-full" />}>
        <CuotasAlumno
          supabase={supabase}
          alumnoId={alumno.id}
          nombre={alumno.nombres}
          archivado={archivado}
        />
      </Suspense>

      <Suspense fallback={<Esqueleto className="mb-4 h-48 w-full" />}>
        <PlanAlumno
          supabase={supabase}
          alumnoId={alumno.id}
          nombre={alumno.nombres}
          archivado={archivado}
        />
      </Suspense>

      {/* Lo que el alumno apunta desde su app: revisión semanal y entrenos registrados por él. */}
      <Suspense fallback={<Esqueleto className="mb-4 h-32 w-full" />}>
        <LoQueCuenta
          supabase={supabase}
          alumnoId={alumno.id}
          nombre={alumno.nombres}
          conectado={Boolean(alumno.usuario_id)}
        />
      </Suspense>

      <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Tarjeta className="min-w-0 overflow-hidden">
          <section aria-labelledby="titulo-mediciones">
            <CabeceraTarjeta
              id="titulo-mediciones"
              titulo={`Mediciones${totalMediciones ? ` · ${totalMediciones}` : ""}`}
            />
            {!archivado && (
              <div className="border-b border-linea px-4 py-3">
                <FormularioMedicion
                  accion={registrarMedicion.bind(null, alumno.id)}
                  hoy={hoy}
                />
              </div>
            )}
            {historial.length === 0 ? (
              <div className="p-4">
                <Vacio
                  titulo="Sin mediciones"
                  texto="La primera servirá como punto de partida para ver su progreso."
                  className="py-8"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="etiqueta bg-hueso/50 text-left">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-2.5 font-medium whitespace-nowrap"
                      >
                        Fecha
                      </th>
                      {columnas.map((c) => (
                        <th
                          key={c.clave}
                          scope="col"
                          className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                        >
                          {c.titulo}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-linea">
                    {historial.map((m, i) => (
                      // La medición más reciente es la vigente: muesca de acento, como la fila "ahora".
                      // La muesca va en la primera celda: un ::before en el <tr> se volvería una celda más.
                      <tr
                        key={m.id}
                        className={
                          i === 0
                            ? "bg-hueso/60"
                            : "transition-colors duration-150 hover:bg-hueso/40"
                        }
                      >
                        <th
                          scope="row"
                          className={`cifra px-4 py-2.5 text-left font-medium whitespace-nowrap ${i === 0 ? "muesca" : ""}`}
                        >
                          {fechaCorta(m.medido_en)}
                          {i === 0 && (
                            <span className="sr-only"> (la más reciente)</span>
                          )}
                        </th>
                        {columnas.map((c) => (
                          <td
                            key={c.clave}
                            className={`cifra px-3 py-2.5 text-right ${i === 0 ? "text-tinta" : "text-grafito"}`}
                          >
                            {numero(m[c.clave] as number | null)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(totalMediciones ?? 0) > historial.length && (
                  <Link
                    href={`/progreso?alumno=${alumno.id}`}
                    className="flex items-center justify-between border-t border-linea bg-hueso/50 px-4 py-2.5 text-sm font-medium text-grafito transition-colors hover:text-tinta"
                  >
                    <span>
                      Las <span className="cifra">{historial.length}</span> más
                      recientes · ver las{" "}
                      <span className="cifra">{totalMediciones}</span> en
                      Progreso
                    </span>
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                )}
              </div>
            )}
          </section>
        </Tarjeta>

        <Tarjeta className="min-w-0 overflow-hidden">
          <section
            id="notas"
            aria-labelledby="titulo-notas"
            className="scroll-mt-20"
          >
            <CabeceraTarjeta
              id="titulo-notas"
              titulo={`Notas${totalNotas ? ` · ${totalNotas}` : ""}`}
            />
            <div className="border-b border-linea p-4">
              <FormularioNota accion={agregarNota.bind(null, alumno.id)} />
            </div>
            {notas.length ? (
              <Lista ordenada>
                {notas.map((n) => (
                  <li key={n.id} className="px-4 py-3">
                    <p className="text-sm whitespace-pre-line">{n.contenido}</p>
                    <p className="mt-1.5 text-xs text-tenue">
                      <span className="cifra">{fechaHora(n.creado_en)}</span>
                      {autores.get(n.autor_id)
                        ? ` · ${autores.get(n.autor_id)}`
                        : ""}
                    </p>
                  </li>
                ))}
              </Lista>
            ) : (
              <p className="px-4 py-6 text-sm text-tenue">
                Sin notas todavía. Anota molestias, acuerdos o lo que notes en
                las sesiones.
              </p>
            )}
            {totalNotas > POR_PAGINA && (
              <Paginacion
                pagina={paginaNotas}
                total={totalNotas}
                porPagina={POR_PAGINA}
                href={(n) => urlFicha({ notas: n })}
              />
            )}
          </section>
        </Tarjeta>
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

      {/* Zona de riesgo aparte, al final. */}
      <Tarjeta
        discontinua
        className="mt-8 flex flex-wrap items-center justify-between gap-4 p-4"
      >
        <div>
          <p className="text-sm font-semibold">
            {archivado ? "Alumno archivado" : "Archivar alumno"}
          </p>
          <p className="text-sm text-tenue">
            {archivado
              ? "Reactívalo para volver a agendar y registrar mediciones, o elimínalo para siempre si no tiene sesiones ni citas."
              : "Deja de aparecer en tus listas; su historial se conserva."}
          </p>
        </div>
        {archivado ? (
          <div className="flex flex-wrap items-start gap-2">
            <BotonCambioEstado
              accion={cambiarEstadoAlumno.bind(null, alumno.id, "activo")}
              texto="Reactivar"
            />
            <Suspense fallback={null}>
              <EliminarSiPuede alumnoId={alumno.id} nombre={alumno.nombres} />
            </Suspense>
          </div>
        ) : (
          <BotonCambioEstado
            accion={cambiarEstadoAlumno.bind(null, alumno.id, "archivado")}
            texto="Archivar"
            variante="peligro"
            confirmacion={{
              titulo: `¿Archivar a ${alumno.nombres}?`,
              texto:
                "Su historial se conserva y podrás reactivarlo cuando quieras.",
            }}
          />
        )}
      </Tarjeta>
    </>
  );
}

/** Eliminar solo lo ve el propietario o un administrador (la base tampoco deja a otros). */
async function EliminarSiPuede({
  alumnoId,
  nombre,
}: {
  alumnoId: string;
  nombre: string;
}) {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const { data: membresia } = await supabase
    .from("miembros_organizacion")
    .select("rol")
    .eq("organizacion_id", organizacionId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (membresia?.rol !== "propietario" && membresia?.rol !== "admin")
    return null;
  return (
    <EliminarAlumno
      nombre={nombre}
      accion={eliminarAlumno.bind(null, alumnoId)}
    />
  );
}

function Cifra({
  etiqueta,
  valor,
  unidad,
  detalle,
  pequena = false,
  className = "",
}: {
  etiqueta: string;
  valor: string;
  unidad?: string;
  detalle?: string;
  pequena?: boolean;
  className?: string;
}) {
  return (
    <Tarjeta className={`flex flex-col p-4 ${className}`}>
      <p className="etiqueta">{etiqueta}</p>
      <p className="mt-auto pt-5 leading-none">
        <span
          className={
            pequena
              ? "titulo-display text-[1.75rem] leading-[0.95]"
              : "cifra-display text-5xl"
          }
        >
          {valor}
        </span>
        {unidad && (
          <span className="ml-1.5 font-mono text-xs text-tenue">{unidad}</span>
        )}
      </p>
      {detalle && <p className="mt-2 text-xs text-tenue">{detalle}</p>}
    </Tarjeta>
  );
}
