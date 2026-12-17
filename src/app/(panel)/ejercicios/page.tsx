import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import { Encabezado } from "@/components/comunes/encabezado";
import { Esqueleto, EsqueletoLista } from "@/components/ui/esqueleto";
import { Biblioteca } from "./biblioteca";

export const metadata: Metadata = { title: "Ejercicios" };

export default function PaginaEjercicios({ searchParams }: PageProps<"/ejercicios">) {
  return (
    <>
      <Encabezado
        titulo="Ejercicios"
        miga="Entrenamiento"
        descripcion="Elige músculos en el mapa y te sugerimos ejercicios ordenados por relevancia."
        acciones={
          <EnlaceBoton href="/maestros/ejercicios/nuevo" variante="secundario">
            <Plus aria-hidden className="size-4" /> Crear ejercicio
          </EnlaceBoton>
        }
      />
      <Suspense fallback={<Cargando />}>
        <Biblioteca searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function Cargando() {
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Esqueleto className="h-[30rem] w-full" />
      <EsqueletoLista filas={8} />
    </div>
  );
}
