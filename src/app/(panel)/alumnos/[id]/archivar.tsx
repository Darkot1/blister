import { Suspense } from "react";
import { Tarjeta } from "@/components/ui/tarjeta";
import { obtenerContexto } from "@/lib/sesion";
import { cambiarEstadoAlumno, eliminarAlumno } from "../acciones";
import { BotonCambioEstado } from "./componentes";
import { EliminarAlumno } from "./eliminar-alumno";

/** Zona de riesgo, al final de la ficha: archivar, reactivar o eliminar. */
export function ZonaArchivo({ alumnoId, nombre, archivado }: { alumnoId: string; nombre: string; archivado: boolean }) {
  return (
    <Tarjeta discontinua className="mt-8 flex flex-wrap items-center justify-between gap-4 p-4">
      <div>
        <p className="text-sm font-semibold">{archivado ? "Alumno archivado" : "Archivar alumno"}</p>
        <p className="text-sm text-tenue">
          {archivado
            ? "Reactívalo para volver a agendar y registrar mediciones, o elimínalo para siempre si no tiene sesiones ni citas."
            : "Deja de aparecer en tus listas; su historial se conserva."}
        </p>
      </div>
      {archivado ? (
        <div className="flex flex-wrap items-start gap-2">
          <BotonCambioEstado accion={cambiarEstadoAlumno.bind(null, alumnoId, "activo")} texto="Reactivar" />
          <Suspense fallback={null}>
            <EliminarSiPuede alumnoId={alumnoId} nombre={nombre} />
          </Suspense>
        </div>
      ) : (
        <BotonCambioEstado
          accion={cambiarEstadoAlumno.bind(null, alumnoId, "archivado")}
          texto="Archivar"
          variante="peligro"
          confirmacion={{ titulo: `¿Archivar a ${nombre}?`, texto: "Su historial se conserva y podrás reactivarlo cuando quieras." }}
        />
      )}
    </Tarjeta>
  );
}

/** Eliminar solo lo ve el propietario o un administrador (la base tampoco deja a otros). */
async function EliminarSiPuede({ alumnoId, nombre }: { alumnoId: string; nombre: string }) {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const { data: membresia } = await supabase
    .from("miembros_organizacion")
    .select("rol")
    .eq("organizacion_id", organizacionId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (membresia?.rol !== "propietario" && membresia?.rol !== "admin") return null;
  return <EliminarAlumno nombre={nombre} accion={eliminarAlumno.bind(null, alumnoId)} />;
}
