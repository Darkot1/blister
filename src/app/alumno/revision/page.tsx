import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { fechaSinAnio } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiPlanHoy, MiRevisionSemanal } from "@/lib/supabase/tipos-bd";
import { FormularioRevision } from "./formulario";

export const metadata: Metadata = { title: "Mi semana" };

/** Revisión semanal: el alumno cuenta cómo durmió, comió y se sintió. El entrenador la ve en su ficha. */
export default function PaginaRevision({ searchParams }: PageProps<"/alumno/revision">) {
  return (
    <>
      <Link href="/alumno" className="mb-6 inline-flex items-center gap-1 text-sm text-grafito hover:text-tinta">
        <ArrowLeft aria-hidden className="size-4" /> Mi plan
      </Link>
      <Suspense fallback={<Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/alumno/revision">["searchParams"] }) {
  const { alumno } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  // Con varios entrenadores, ?alumno= dice para cuál; sin él, el primero.
  const { data: entradas } = await supabase.rpc("mi_plan_de_hoy");
  const lista = (entradas ?? []) as MiPlanHoy[];
  const elegido = lista.find((e) => e.alumno_id === alumno) ?? lista[0];
  if (!elegido) redirect("/alumno");

  const { data, error } = await supabase.rpc("mi_revision_semanal", { p_alumno_id: elegido.alumno_id });
  if (error || !data) throw new Error("No se pudo cargar tu revisión.");
  const datos = data as MiRevisionSemanal;

  return (
    <section aria-labelledby="titulo-revision">
      <p className="etiqueta">{lista.length > 1 ? `Para ${elegido.espacio}` : `Semana del ${fechaSinAnio(datos.semana)}`}</p>
      <h1 id="titulo-revision" className="titulo-display mt-1 text-[2rem] leading-tight">
        ¿Cómo te fue esta semana?
      </h1>
      <p className="mt-2 text-sm text-grafito">
        {datos.revision
          ? "Ya la enviaste. Si algo cambió, corrígela hasta el domingo."
          : "Toma un minuto. Tu entrenador lo usa para ajustar tu plan."}
      </p>
      <FormularioRevision datos={datos} />
    </section>
  );
}
