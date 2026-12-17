import { notFound } from "next/navigation";
import { Encabezado } from "@/components/comunes/encabezado";
import { obtenerContexto } from "@/lib/sesion";
import { FormularioAlumno } from "../../formulario-alumno";
import { actualizarAlumno } from "../../acciones";

/** Datos del alumno y su formulario; la página completa añade el encabezado, el modal no. */
export async function EdicionAlumno({ id, conEncabezado }: { id: string; conEncabezado?: boolean }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await obtenerContexto();
  const [{ data: alumno }, { data: objetivo }] = await Promise.all([
    supabase
      .from("alumnos")
      .select("id, nombres, apellidos, correo, telefono, fecha_nacimiento, fecha_inicio, estado")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("objetivos_alumno")
      .select("tipo, nombre, fecha_meta")
      .eq("alumno_id", id)
      .eq("es_principal", true)
      .eq("estado", "activo")
      .maybeSingle(),
  ]);
  if (!alumno) notFound();

  return (
    <>
      {conEncabezado && (
        <Encabezado
          titulo="Editar alumno"
          volver={{ href: `/alumnos/${id}`, texto: `${alumno.nombres} ${alumno.apellidos}` }}
        />
      )}
      <FormularioAlumno
        accion={actualizarAlumno.bind(null, id)}
        alumno={alumno}
        objetivo={objetivo}
        textoBoton="Guardar cambios"
        cancelarHref={`/alumnos/${id}`}
      />
    </>
  );
}
