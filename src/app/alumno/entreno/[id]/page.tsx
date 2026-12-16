import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { prescripcion } from "@/lib/alumno/plan-hoy";
import { numero } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiEntreno } from "@/lib/supabase/tipos-bd";
import { FormularioEntreno } from "./formulario";

export const metadata: Metadata = { title: "Mi entreno" };

/** El alumno apunta lo que hizo en cada serie. Una vez terminado, solo lo ve. */
export default function PaginaEntreno({ params }: PageProps<"/alumno/entreno/[id]">) {
  return (
    <>
      <Link href="/alumno" className="mb-6 inline-flex items-center gap-1 text-sm text-grafito hover:text-tinta">
        <ArrowLeft aria-hidden className="size-4" /> Mi plan
      </Link>
      <Suspense fallback={<Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/alumno/entreno/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  const { data, error } = await supabase.rpc("mi_entreno", { p_sesion_id: id });
  // 42501: no es suyo (o ya no está conectado): se trata como inexistente.
  if (error || !data) notFound();
  const entreno = data as MiEntreno;

  return (
    <section aria-labelledby="titulo-entreno">
      <p className="etiqueta">{entreno.estado === "completada" ? "Entreno terminado" : "Registrando"}</p>
      <h1 id="titulo-entreno" className="titulo-display mt-1 text-[2rem] leading-tight">
        {entreno.dia ?? "Mi entreno"}
      </h1>

      {entreno.estado === "completada" ? (
        <Resumen entreno={entreno} />
      ) : (
        <>
          <p className="mt-2 text-sm text-grafito">
            Apunta el peso y las repeticiones que hiciste y marca cada serie. Tu entrenador lo ve al momento.
          </p>
          <FormularioEntreno entreno={entreno} />
        </>
      )}
    </section>
  );
}

function Resumen({ entreno }: { entreno: MiEntreno }) {
  return (
    <div className="mt-4 space-y-3">
      {entreno.ejercicios.map((e) => {
        const hechas = e.series.filter((s) => s.completada);
        return (
          <div key={e.id} className="rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea">
            <p className="font-medium">{e.nombre}</p>
            {e.prescripcion && <p className="cifra text-xs text-tenue">Plan: {prescripcion(e.prescripcion)}</p>}
            {hechas.length ? (
              <ol className="mt-2 space-y-1">
                {hechas.map((s) => (
                  <li key={s.id} className="cifra flex items-center gap-2 text-sm">
                    <Check aria-hidden className="size-3.5 text-exito" />
                    Serie {s.numero_serie}: {s.peso !== null ? `${numero(s.peso, 2)} ${s.unidad_peso}` : "sin peso"}
                    {s.repeticiones !== null && ` × ${s.repeticiones}`}
                    {s.rpe !== null && <span className="text-tenue"> · {s.rpe >= 10 ? "al fallo" : `sobraban ${numero(10 - s.rpe)}`}</span>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-tenue">Sin series marcadas.</p>
            )}
          </div>
        );
      })}
      {(entreno.rpe !== null || entreno.comentario) && (
        <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-4 text-sm ring-1 ring-linea">
          {entreno.rpe !== null && <p>Esfuerzo: {numero(entreno.rpe)} de 10</p>}
          {entreno.comentario && <p className="mt-1 whitespace-pre-line text-grafito">{entreno.comentario}</p>}
        </div>
      )}
    </div>
  );
}
