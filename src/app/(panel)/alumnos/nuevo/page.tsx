import type { Metadata } from "next";
import { Encabezado } from "@/components/comunes/encabezado";
import { FormularioAlumno } from "../formulario-alumno";
import { crearAlumno } from "../acciones";

export const metadata: Metadata = { title: "Nuevo alumno" };

/** Página completa al entrar por URL o recargar; desde la app se abre como modal (`@modal/(.)alumnos/nuevo`). */
export default function PaginaNuevoAlumno() {
  return (
    <>
      <Encabezado
        titulo="Nuevo alumno"
        descripcion="Solo el nombre es obligatorio; el resto lo puedes completar después."
        volver={{ href: "/alumnos", texto: "Alumnos" }}
      />
      <FormularioAlumno accion={crearAlumno} textoBoton="Crear alumno" cancelarHref="/alumnos" />
    </>
  );
}
