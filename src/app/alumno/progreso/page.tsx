import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { miProgreso } from "@/lib/entrenamiento/progreso";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiPlanHoy } from "@/lib/supabase/tipos-bd";
import { Constancia } from "./constancia";
import { Ejercicios } from "./ejercicios";
import { PesoCorporal } from "./peso-corporal";

export const metadata: Metadata = { title: "Mi progreso" };

/** Lo que el alumno ha avanzado: constancia, fuerza estimada en cada ejercicio y peso corporal. */
export default function PaginaProgreso({
  searchParams,
}: PageProps<"/alumno/progreso">) {
  return (
    <>
      <Link
        href="/alumno"
        className="mb-6 inline-flex items-center gap-1 text-sm text-grafito hover:text-tinta"
      >
        <ArrowLeft aria-hidden className="size-4" /> Mi plan
      </Link>
      <Suspense
        fallback={
          <Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({
  searchParams,
}: {
  searchParams: PageProps<"/alumno/progreso">["searchParams"];
}) {
  const { alumno } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  // Con varios entrenadores, ?alumno= dice de cuál; sin él, el primero.
  const { data: entradas } = await supabase.rpc("mi_plan_de_hoy");
  const lista = (entradas ?? []) as MiPlanHoy[];
  const elegido = lista.find((e) => e.alumno_id === alumno) ?? lista[0];
  if (!elegido) redirect("/alumno");

  const datos = await miProgreso(supabase, elegido.alumno_id);
  if (!datos) throw new Error("No se pudo cargar tu progreso.");

  return (
    <section aria-labelledby="titulo-progreso" className="space-y-4">
      <div>
        <p className="etiqueta">
          {lista.length > 1 ? `Con ${elegido.espacio}` : "Tu avance"}
        </p>
        <h1
          id="titulo-progreso"
          className="titulo-display mt-1 text-[2rem] leading-tight"
        >
          Mi progreso
        </h1>
      </div>

      {datos.total === 0 ? (
        <p className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 text-grafito ring-1 ring-linea">
          Aún no hay entrenos terminados. Cuando registres el primero, aquí
          verás cómo avanzas.
        </p>
      ) : (
        <>
          <Constancia datos={datos} />
          <Ejercicios ejercicios={datos.ejercicios} />
        </>
      )}
      <PesoCorporal peso={datos.peso} />
    </section>
  );
}
