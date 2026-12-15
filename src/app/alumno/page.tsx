import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LogOut, PlayCircle } from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { clasesBoton } from "@/components/ui/boton";
import { prescripcion, videoSeguro, descanso } from "@/lib/alumno/plan-hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { BloqueDelDia, MiPlanHoy } from "@/lib/supabase/tipos-bd";
import { salirAlumno } from "./acciones";

export const metadata: Metadata = { title: "Mi plan" };

/** Lo que ve el alumno al entrar: su plan activo y el día que le toca hoy. Solo lectura. */
export default function PaginaAlumno() {
  return (
    <>
      <Suspense fallback={<Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
        <Contenido />
      </Suspense>
      <form action={salirAlumno} className="mt-8 flex justify-center">
        <button type="submit" className={clasesBoton("secundario", "h-9 text-sm")}>
          <LogOut aria-hidden className="size-4" /> Salir
        </button>
      </form>
    </>
  );
}

async function Contenido() {
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  const { data, error } = await supabase.rpc("mi_plan_de_hoy");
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
      {entradas.map((e) => (
        <PlanDeUnEspacio key={e.alumno_id} entrada={e} varios={entradas.length > 1} />
      ))}
    </div>
  );
}

function PlanDeUnEspacio({ entrada, varios }: { entrada: MiPlanHoy; varios: boolean }) {
  const { plan } = entrada;
  return (
    <section aria-labelledby={`plan-${entrada.alumno_id}`}>
      <p className="etiqueta">{varios ? entrada.espacio : `Con ${entrada.espacio}`}</p>
      <h1 id={`plan-${entrada.alumno_id}`} className="titulo-display mt-1 text-[2rem] leading-tight">
        Hola, {entrada.nombres}
      </h1>

      {!plan ? (
        <p className="mt-4 rounded-[var(--radius-tarjeta)] bg-superficie p-6 text-grafito ring-1 ring-linea">
          Tu entrenador todavía no te asigna un plan. Cuando lo haga, aparecerá aquí.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
            <p className="text-sm text-tenue">Tu plan</p>
            <p className="font-semibold">{plan.nombre}</p>
            {plan.descripcion && <p className="mt-1 text-sm whitespace-pre-line text-grafito">{plan.descripcion}</p>}
            {plan.dias.length > 1 && (
              <ol aria-label="Días del plan" className="mt-3 flex flex-wrap gap-1.5">
                {plan.dias.map((d) => (
                  <li
                    key={d.id}
                    aria-current={d.hoy ? "step" : undefined}
                    className={`rounded-full px-2.5 py-1 text-xs ${d.hoy ? "bg-tinta text-fondo" : "bg-hueso text-grafito"}`}
                  >
                    {d.nombre}
                    {d.hoy && <span className="sr-only"> (hoy)</span>}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {plan.hoy ? (
            <div className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
              <div className="border-b border-linea p-5">
                <p className="etiqueta">Hoy te toca</p>
                <h2 className="titulo-display mt-1 text-[1.5rem] leading-tight">{plan.hoy.nombre}</h2>
                {plan.hoy.descripcion && <p className="mt-1 text-sm whitespace-pre-line text-grafito">{plan.hoy.descripcion}</p>}
              </div>
              {plan.hoy.bloques.length ? (
                <ol className="divide-y divide-linea">
                  {plan.hoy.bloques.map((b, i) => (
                    <Bloque key={i} bloque={b} />
                  ))}
                </ol>
              ) : (
                <p className="p-5 text-sm text-tenue">Este día aún no tiene ejercicios.</p>
              )}
            </div>
          ) : (
            <p className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 text-sm text-tenue ring-1 ring-linea">Tu plan aún no tiene días.</p>
          )}
        </div>
      )}
    </section>
  );
}

function Bloque({ bloque }: { bloque: BloqueDelDia }) {
  const detalle = [bloque.rondas ? `${bloque.rondas} rondas` : null, descanso(bloque.descanso_segundos) ? `descanso ${descanso(bloque.descanso_segundos)}` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="p-5">
      <h3 className="font-semibold">{bloque.nombre}</h3>
      {detalle && <p className="cifra text-xs text-tenue">{detalle}</p>}
      {bloque.notas && <p className="mt-1 text-sm whitespace-pre-line text-grafito">{bloque.notas}</p>}
      <ol className="mt-3 space-y-3">
        {bloque.ejercicios.map((e, i) => {
          const video = videoSeguro(e.video_url);
          const linea = prescripcion(e);
          return (
            <li key={i} className="rounded-[var(--radius-control)] bg-hueso/60 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{e.nombre}</p>
                {video && (
                  <a
                    href={video}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-sm text-grafito underline-offset-2 hover:text-tinta hover:underline"
                  >
                    <PlayCircle aria-hidden className="size-4" /> Video
                  </a>
                )}
              </div>
              {linea && <p className="cifra mt-0.5 text-sm text-tinta">{linea}</p>}
              {e.notas && <p className="mt-1 text-sm whitespace-pre-line text-grafito">{e.notas}</p>}
              {e.instrucciones && (
                <details className="mt-2 text-sm text-grafito">
                  <summary className="cursor-pointer text-tenue">Cómo se hace</summary>
                  <p className="mt-1 whitespace-pre-line">{e.instrucciones}</p>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </li>
  );
}

function Caja({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8">
      <h1 className="titulo-display text-[1.75rem] leading-tight">{titulo}</h1>
      <p className="mt-2 text-grafito">{children}</p>
    </div>
  );
}
