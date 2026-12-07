import { Suspense } from "react";
import { Esqueleto } from "@/components/ui/esqueleto";
import { ModalRuta } from "@/components/ui/modal-ruta";
import { EdicionAlumno } from "../../../../alumnos/[id]/editar/edicion";

/** "Editar alumno" abierto desde la app: modal sobre la página actual (perfil o calendario). */
export default function ModalEditarAlumno({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Modal params={params} />
    </Suspense>
  );
}

async function Modal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <ModalRuta ruta={`/alumnos/${id}/editar`} titulo="Editar alumno" amplio>
      <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
        <EdicionAlumno id={id} />
      </Suspense>
    </ModalRuta>
  );
}
