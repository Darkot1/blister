import { ModalRuta } from "@/components/ui/modal-ruta";
import { FormularioAlumno } from "../../../alumnos/formulario-alumno";
import { crearAlumno } from "../../../alumnos/acciones";

/** "Nuevo alumno" abierto desde la app: modal sobre la página actual, con la misma URL que la página completa. */
export default function ModalNuevoAlumno() {
  return (
    <ModalRuta ruta="/alumnos/nuevo" titulo="Nuevo alumno" amplio>
      <p className="mb-4 text-sm text-tenue">Solo el nombre es obligatorio; el resto lo puedes completar después.</p>
      <FormularioAlumno accion={crearAlumno} textoBoton="Crear alumno" cancelarHref="/alumnos" />
    </ModalRuta>
  );
}
