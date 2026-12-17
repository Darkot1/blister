import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Archive, ArchiveRestore, Copy } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Esqueleto } from "@/components/ui/esqueleto";
import { hoyLocal } from "@/lib/calendario";
import { cargarCatalogo, cargarPlantilla } from "@/lib/entrenamiento/cargar";
import { cargarAvisosCondiciones } from "@/lib/entrenamiento/condiciones";
import { ETIQUETA_TIPO_OBJETIVO, fechaCorta } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { asignarRutina, cambiarEstadoRutina, duplicarRutina } from "../../acciones";
import { CargandoConstructor } from "../../constructor/cargando";
import { EliminarRutina } from "./eliminar-rutina";
import { ConstructorRutina } from "../../constructor/constructor";
import { estadoInicial } from "../../constructor/estado";
import { BotonAccion } from "@/components/ui/boton-accion";

export const metadata: Metadata = { title: "Rutina" };

export default function PaginaRutina({ params }: PageProps<"/entrenamiento/rutinas/[id]">) {
  return (
    <Suspense
      fallback={
        <>
          <Esqueleto className="mb-6 h-20 w-full max-w-md" />
          <CargandoConstructor />
        </>
      }
    >
      <Rutina params={params} />
    </Suspense>
  );
}

async function Rutina({ params }: { params: PageProps<"/entrenamiento/rutinas/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase } = await obtenerContexto();
  const [rutina, catalogo, { data: alumnos }, { data: activos }, condiciones] = await Promise.all([
    cargarPlantilla(supabase, id),
    cargarCatalogo(supabase),
    // Selector «Asignar a alumno» (con buscador): tope de seguridad, como en el calendario.
    supabase.from("alumnos").select("id, nombres, apellidos").eq("estado", "activo").order("nombres").order("apellidos").limit(1000),
    supabase.from("planes").select("alumno_id, nombre").eq("estado", "activo").limit(1000),
    // Lesiones activas de tus alumnos: el diálogo de asignar avisa si la rutina carga sus zonas.
    cargarAvisosCondiciones(supabase),
  ]);
  if (!rutina) notFound();

  const planActivo = new Map((activos ?? []).map((p) => [p.alumno_id, p.nombre]));
  const archivada = rutina.estado === "archivado";

  return (
    <>
      <Encabezado
        titulo={rutina.nombre}
        volver={{ href: "/entrenamiento", texto: "Rutinas y planes" }}
        descripcion={
          <>
            {rutina.tipo_objetivo ? ETIQUETA_TIPO_OBJETIVO[rutina.tipo_objetivo] : "Sin objetivo"} · Actualizada el{" "}
            <span className="cifra">{fechaCorta(rutina.actualizado_en)}</span>
          </>
        }
        acciones={
          <BotonAccion accion={duplicarRutina.bind(null, id)} textoPendiente="Duplicando…">
            <Copy aria-hidden className="size-4" /> Duplicar
          </BotonAccion>
        }
      />

      {archivada && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-l-[3px] border-aviso/30 border-l-aviso bg-aviso/[0.06] px-4 py-3 text-sm">
          <p className="flex items-center gap-2.5">
            <Archive aria-hidden className="size-4 shrink-0 text-aviso" />
            Esta rutina está archivada: no aparece en la lista de rutinas activas.
          </p>
          <BotonAccion accion={cambiarEstadoRutina.bind(null, id, "activo")} textoPendiente="Restaurando…">
            <ArchiveRestore aria-hidden className="size-4" /> Restaurar
          </BotonAccion>
        </div>
      )}

      <ConstructorRutina
        id={id}
        inicial={estadoInicial(rutina)}
        catalogo={catalogo}
        asignacion={{
          accion: asignarRutina.bind(null, id),
          alumnos: (alumnos ?? []).map((a) => ({
            id: a.id,
            nombre: `${a.nombres} ${a.apellidos}`,
            planActivo: planActivo.get(a.id) ?? null,
          })),
          hoy: hoyLocal(),
          condiciones,
        }}
      />

      <section aria-labelledby="titulo-archivar" className="mt-10 rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 p-4 sm:p-5">
          <h2 id="titulo-archivar" className="titulo-display text-[1.5rem] leading-none">
            {archivada ? "Eliminar rutina" : "Archivar o eliminar rutina"}
          </h2>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-sm text-tenue">
              {archivada
                ? "Bórrala para siempre si ya no la vas a usar. Los planes que asignaste con ella se conservan."
                : "Archivar la saca de tus rutinas activas y puedes restaurarla cuando quieras. Eliminar la borra para siempre. En ambos casos, los planes que ya asignaste con ella no cambian."}
            </p>
            <div className="flex flex-wrap gap-2">
              {!archivada && (
                <BotonAccion accion={cambiarEstadoRutina.bind(null, id, "archivado")} textoPendiente="Archivando…">
                  <Archive aria-hidden className="size-4" /> Archivar
                </BotonAccion>
              )}
              <EliminarRutina id={id} nombre={rutina.nombre} />
            </div>
          </div>
        </section>
    </>
  );
}
