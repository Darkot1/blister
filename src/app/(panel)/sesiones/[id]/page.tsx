import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { AvisoEjercicioCondicion, ResumenCondiciones } from "@/components/comunes/aviso-condiciones";
import { avisosDeEjercicio } from "@/lib/condiciones";
import { cargarAvisosCondiciones, musculosDeEjercicios } from "@/lib/entrenamiento/condiciones";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { Esqueleto } from "@/components/ui/esqueleto";
import { cargarSesion } from "@/lib/entrenamiento/sesiones";
import { etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { hora } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { RegistroSesion } from "./registro";

export const metadata: Metadata = { title: "Sesión" };

const ESTADO: Record<string, string> = {
  programada: "Por empezar",
  en_curso: "En curso",
  completada: "Completada",
  cancelada: "Cancelada",
  omitida: "No asistió",
};

/** Marca cuadrada del estado (con su texto al lado, nunca sola). */
const MARCA: Record<string, string> = {
  programada: "ring-1 ring-inset ring-tenue",
  en_curso: "bg-acento",
  completada: "bg-exito",
  cancelada: "bg-tenue/60",
  omitida: "bg-aviso",
};

export default function PaginaSesion({ params }: PageProps<"/sesiones/[id]">) {
  return (
    <Suspense
      fallback={
        <>
          <Esqueleto className="mb-8 h-24 w-full max-w-md" />
          <Esqueleto className="mb-4 h-14" />
          <Esqueleto className="mb-4 h-64" />
          <Esqueleto className="h-64" />
        </>
      }
    >
      <Sesion params={params} />
    </Suspense>
  );
}

async function Sesion({ params }: { params: PageProps<"/sesiones/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await obtenerContexto();
  const datos = await cargarSesion(supabase, id);
  if (!datos) notFound();
  const { sesion, alumno, dia, plan, ejercicios } = datos;
  const cuando = sesion.programada_para;

  // Lesiones activas del alumno: una franja arriba y un aviso en cada ejercicio que carga su zona.
  const condiciones = alumno ? await cargarAvisosCondiciones(supabase, alumno.id) : [];
  const avisos: Record<string, React.ReactNode> = {};
  if (condiciones.some((c) => c.musculos.length)) {
    const { porEjercicio, nombre } = await musculosDeEjercicios(supabase, [...new Set(ejercicios.map((e) => e.ejercicioId))]);
    for (const e of ejercicios) {
      const lista = avisosDeEjercicio(porEjercicio.get(e.ejercicioId) ?? [], condiciones);
      if (lista.length) {
        avisos[e.id] = <AvisoEjercicioCondicion avisos={lista} nombreMusculo={(slug) => nombre.get(slug) ?? slug} className="mt-1.5" />;
      }
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Encabezado
        volver={{ href: "/sesiones", texto: "Sesiones" }}
        titulo={dia ? `${dia.nombre}` : "Sesión"}
        figura={alumno && <Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} />}
        descripcion={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {alumno && (
              <Link href={`/alumnos/${alumno.id}`} className="font-medium text-tinta hover:underline">
                {alumno.nombres} {alumno.apellidos}
              </Link>
            )}
            {cuando && (
              <span>
                · {etiquetaDiaLarga(partesLocales(cuando).fecha)}, {hora(cuando)}
              </span>
            )}
            {plan && (
              <span>
                ·{" "}
                <Link href={`/entrenamiento/planes/${plan.id}`} className="underline underline-offset-2 hover:text-tinta">
                  {plan.nombre}
                </Link>
              </span>
            )}
            <span className="inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium text-grafito">
              <span aria-hidden className={`size-1.5 rounded-[1px] ${MARCA[sesion.estado] ?? "bg-tenue/60"}`} />
              {ESTADO[sesion.estado] ?? sesion.estado}
            </span>
            {sesion.registrada_por_alumno && (
              <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium text-grafito">
                La registró {alumno?.nombres ?? "el alumno"}
              </span>
            )}
          </span>
        }
      />
      {sesion.comentario_alumno && (
        <figure className="mb-4 rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea">
          <figcaption className="text-xs text-tenue">{alumno ? `${alumno.nombres} escribió` : "El alumno escribió"}</figcaption>
          <blockquote className="mt-1 text-sm whitespace-pre-line text-tinta">{sesion.comentario_alumno}</blockquote>
        </figure>
      )}
      {alumno && (
        <ResumenCondiciones alumno={alumno.nombres} condiciones={condiciones} href={`/alumnos/${alumno.id}#condiciones`} className="mb-4" />
      )}
      <RegistroSesion
        avisos={avisos}
        barra={
          alumno && (
            // Fija arriba con el marcador: quién entrena y su ficha, a mano en toda la sesión.
            <div className="flex items-center gap-3">
              <Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="sm" />
              <p className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-semibold">
                  {alumno.nombres} {alumno.apellidos}
                </span>
                <span className="block truncate text-xs text-tenue">{dia ? dia.nombre : "Sesión libre"}</span>
              </p>
              <EnlaceBoton href={`/alumnos/${alumno.id}`} variante="secundario" className="h-9 px-3">
                <UserRound aria-hidden className="size-4" /> Ver alumno
              </EnlaceBoton>
            </div>
          )
        }
        sesionId={sesion.id}
        completada={sesion.estado === "completada"}
        cerrada={sesion.estado === "cancelada" || sesion.estado === "omitida" ? ESTADO[sesion.estado] : null}
        rpe={sesion.rpe_sesion}
        notas={sesion.notas}
        ejercicios={ejercicios}
      />
    </div>
  );
}
