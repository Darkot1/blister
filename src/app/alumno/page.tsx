import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { clasesBoton } from "@/components/ui/boton";
import { Aviso } from "@/components/ui/aviso";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiPlanHoy } from "@/lib/supabase/tipos-bd";
import { salirAlumno } from "./acciones";
import { Caja, PlanDeUnEspacio } from "./plan-hoy";
import { MisCuotas } from "./tarjetas";

export const metadata: Metadata = { title: "Mi plan" };

/** Lo que ve el alumno al entrar: su plan activo, el día que le toca hoy, registrar el entreno y la revisión semanal. */
export default function PaginaAlumno({ searchParams }: PageProps<"/alumno">) {
  return (
    <>
      <Suspense fallback={<Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
      <form action={salirAlumno} className="mt-8 flex justify-center">
        <button type="submit" className={clasesBoton("secundario", "h-9 text-sm")}>
          <LogOut aria-hidden className="size-4" /> Salir
        </button>
      </form>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/alumno">["searchParams"] }) {
  const parametros = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  const [{ data, error }, { data: cuotas }] = await Promise.all([supabase.rpc("mi_plan_de_hoy"), supabase.rpc("mis_cuotas")]);
  if (error) throw new Error("No se pudo cargar tu plan.");
  const entradas = (data ?? []) as MiPlanHoy[];

  if (!entradas.length) {
    return (
      <Caja titulo="Aún no estás conectado">
        Tu cuenta todavía no está conectada con un entrenador. Pídele tu enlace de acceso y ábrelo con este mismo correo.
      </Caja>
    );
  }

  return (
    <div className="space-y-8">
      {parametros.entreno === "listo" && <Aviso tipo="exito">Listo, tu entreno quedó registrado. Tu entrenador ya lo puede ver.</Aviso>}
      {parametros.revision === "lista" && <Aviso tipo="exito">Gracias, tu entrenador ya puede ver cómo te fue esta semana.</Aviso>}
      {entradas.map((e) => (
        <PlanDeUnEspacio key={e.alumno_id} entrada={e} varios={entradas.length > 1} />
      ))}
      {cuotas && cuotas.length > 0 && <MisCuotas cuotas={cuotas} varios={entradas.length > 1} />}
    </div>
  );
}
