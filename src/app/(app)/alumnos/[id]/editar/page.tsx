import type { Metadata } from "next";
import { Suspense } from "react";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EdicionAlumno } from "./edicion";

export const metadata: Metadata = { title: "Editar alumno" };

/** Página completa al entrar por URL o recargar; desde la app se abre como modal (`@modal/(.)alumnos/[id]/editar`). */
export default function PaginaEditarAlumno({ params }: PageProps<"/alumnos/[id]/editar">) {
  return (
    <Suspense fallback={<Esqueleto className="h-[36rem] max-w-2xl" />}>
      <Edicion params={params} />
    </Suspense>
  );
}

async function Edicion({ params }: { params: PageProps<"/alumnos/[id]/editar">["params"] }) {
  const { id } = await params;
  return <EdicionAlumno id={id} conEncabezado />;
}
