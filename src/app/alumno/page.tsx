import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  LogOut,
  MessageSquareText,
  PlayCircle,
  Wallet,
} from "lucide-react";
import { Pulso } from "@/components/ui/movimiento";
import { clasesBoton, EnlaceBoton } from "@/components/ui/boton";
import { Aviso } from "@/components/ui/aviso";
import { prescripcion, videoSeguro, descanso } from "@/lib/alumno/plan-hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { BloqueDelDia, MiCuota, MiPlanHoy } from "@/lib/supabase/tipos-bd";
import { hoyLocal } from "@/lib/calendario";
import { montoTexto, textoVencimiento } from "@/lib/cuotas";
import { fechaCorta } from "@/lib/formato";
import { salirAlumno } from "./acciones";
import { BotonEmpezarEntreno } from "./formularios";

export const metadata: Metadata = { title: "Mi plan" };

/** Lo que ve el alumno al entrar: su plan activo, el día que le toca hoy, registrar el entreno y la revisión semanal. */
export default function PaginaAlumno({ searchParams }: PageProps<"/alumno">) {
  return (
    <>
      <Suspense
        fallback={
          <Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />
        }
      >
        <Contenido searchParams={searchParams} />
      </Suspense>
      <form action={salirAlumno} className="mt-8 flex justify-center">
        <button
          type="submit"
          className={clasesBoton("secundario", "h-9 text-sm")}
        >
          <LogOut aria-hidden className="size-4" /> Salir
        </button>
      </form>
    </>
  );
}

async function Contenido({
  searchParams,
}: {
  searchParams: PageProps<"/alumno">["searchParams"];
}) {
  const parametros = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  const [{ data, error }, { data: cuotas }] = await Promise.all([
    supabase.rpc("mi_plan_de_hoy"),
    supabase.rpc("mis_cuotas"),
  ]);
  if (error) throw new Error("No se pudo cargar tu plan.");
  const entradas = (data ?? []) as MiPlanHoy[];

  if (!entradas.length) {
    return (
      <Caja titulo="Aún no estás conectado">
        Tu cuenta todavía no está conectada con un entrenador. Pídele tu enlace
        de acceso y ábrelo con este mismo correo.
      </Caja>
    );
  }

  return (
    <div className="space-y-8">
      {parametros.entreno === "listo" && (
        <Aviso tipo="exito">
          Listo, tu entreno quedó registrado. Tu entrenador ya lo puede ver.
        </Aviso>
      )}
      {parametros.revision === "lista" && (
        <Aviso tipo="exito">
          Gracias, tu entrenador ya puede ver cómo te fue esta semana.
        </Aviso>
      )}
      {entradas.map((e) => (
        <PlanDeUnEspacio
          key={e.alumno_id}
          entrada={e}
          varios={entradas.length > 1}
        />
      ))}
      {cuotas && cuotas.length > 0 && (
        <MisCuotas cuotas={cuotas} varios={entradas.length > 1} />
      )}
    </div>
  );
}

function PlanDeUnEspacio({
  entrada,
  varios,
}: {
  entrada: MiPlanHoy;
  varios: boolean;
}) {
  const { plan } = entrada;
  return (
    <section aria-labelledby={`plan-${entrada.alumno_id}`}>
      <p className="etiqueta">
        {varios ? entrada.espacio : `Con ${entrada.espacio}`}
      </p>
      <h1
        id={`plan-${entrada.alumno_id}`}
        className="titulo-display mt-1 text-[2rem] leading-tight"
      >
        Hola, {entrada.nombres}
      </h1>

      {!plan ? (
        <p className="mt-4 rounded-[var(--radius-tarjeta)] bg-superficie p-6 text-grafito ring-1 ring-linea">
          Tu entrenador todavía no te asigna un plan. Cuando lo haga, aparecerá
          aquí.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
            <p className="text-sm text-tenue">Tu plan</p>
            <p className="font-semibold">{plan.nombre}</p>
            {plan.descripcion && (
              <p className="mt-1 text-sm whitespace-pre-line text-grafito">
                {plan.descripcion}
              </p>
            )}
            {plan.dias.length > 1 && (
              <ol
                aria-label="Días del plan"
                className="mt-3 flex flex-wrap gap-1.5"
              >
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
                <h2 className="titulo-display mt-1 text-[1.5rem] leading-tight">
                  {plan.hoy.nombre}
                </h2>
                {plan.hoy.descripcion && (
                  <p className="mt-1 text-sm whitespace-pre-line text-grafito">
                    {plan.hoy.descripcion}
                  </p>
                )}
              </div>
              {plan.hoy.bloques.length ? (
                <ol className="divide-y divide-linea">
                  {plan.hoy.bloques.map((b, i) => (
                    <Bloque key={i} bloque={b} />
                  ))}
                </ol>
              ) : (
                <p className="p-5 text-sm text-tenue">
                  Este día aún no tiene ejercicios.
                </p>
              )}
              {plan.hoy.bloques.length > 0 && (
                <div className="border-t border-linea p-5">
                  {entrada.entreno?.estado === "completada" ? (
                    <Link
                      href={`/alumno/entreno/${entrada.entreno.id}`}
                      className="flex items-center gap-2 text-sm font-medium text-tinta hover:underline"
                    >
                      <CheckCircle2 aria-hidden className="size-4 text-exito" />{" "}
                      Ya registraste el entreno de hoy. Ver lo que hiciste
                    </Link>
                  ) : (
                    <BotonEmpezarEntreno
                      alumnoId={entrada.alumno_id}
                      texto={
                        entrada.entreno
                          ? "Seguir registrando mi entreno"
                          : "Registrar mi entreno"
                      }
                    />
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 text-sm text-tenue ring-1 ring-linea">
              Tu plan aún no tiene días.
            </p>
          )}
        </div>
      )}

      <RevisionSemana entrada={entrada} varios={varios} />
    </section>
  );
}

/** Lo que tiene por pagar, la más próxima primero; las vencidas se marcan. Se paga al entrenador, no aquí. */
function MisCuotas({ cuotas, varios }: { cuotas: MiCuota[]; varios: boolean }) {
  const hoy = hoyLocal();
  return (
    <section
      aria-labelledby="mis-cuotas"
      className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea"
    >
      <div className="flex items-center gap-3 border-b border-linea p-5">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito"
        >
          <Wallet className="size-4" />
        </span>
        <div>
          <h2 id="mis-cuotas" className="text-sm font-semibold">
            Tus pagos
          </h2>
          <p className="text-sm text-tenue">
            Lo que tienes por pagarle a tu entrenador.
          </p>
        </div>
      </div>
      <ul className="divide-y divide-linea">
        {cuotas.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-5 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {c.concepto}
                {varios && <span className="text-tenue"> · {c.espacio}</span>}
              </p>
              <p
                className={`text-xs ${c.vencida ? "text-peligro" : "text-tenue"}`}
              >
                {textoVencimiento(c.vence_el, hoy)} · {fechaCorta(c.vence_el)}
              </p>
            </div>
            <p className="cifra text-sm">{montoTexto(c.monto, c.moneda)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Recordatorio de la revisión semanal: pendiente o ya enviada (se puede corregir hasta el domingo). */
function RevisionSemana({
  entrada,
  varios,
}: {
  entrada: MiPlanHoy;
  varios: boolean;
}) {
  const href = varios
    ? `/alumno/revision?alumno=${entrada.alumno_id}`
    : "/alumno/revision";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito"
        >
          {entrada.revision_semana ? (
            <CheckCircle2 className="size-4 text-exito" />
          ) : (
            <MessageSquareText className="size-4" />
          )}
        </span>
        <div>
          <p className="text-sm font-semibold">Tu semana</p>
          <p className="text-sm text-tenue">
            {entrada.revision_semana
              ? "Ya le contaste a tu entrenador cómo te fue."
              : "Cuéntale a tu entrenador cómo dormiste, comiste y te sentiste."}
          </p>
        </div>
      </div>
      <EnlaceBoton
        href={href}
        variante={entrada.revision_semana ? "secundario" : "placa"}
        className="h-9"
      >
        {entrada.revision_semana ? "Corregir" : "Contar mi semana"}
      </EnlaceBoton>
    </div>
  );
}

function Bloque({ bloque }: { bloque: BloqueDelDia }) {
  const detalle = [
    bloque.rondas ? `${bloque.rondas} rondas` : null,
    descanso(bloque.descanso_segundos)
      ? `descanso ${descanso(bloque.descanso_segundos)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="p-5">
      <h3 className="font-semibold">{bloque.nombre}</h3>
      {detalle && <p className="cifra text-xs text-tenue">{detalle}</p>}
      {bloque.notas && (
        <p className="mt-1 text-sm whitespace-pre-line text-grafito">
          {bloque.notas}
        </p>
      )}
      <ol className="mt-3 space-y-3">
        {bloque.ejercicios.map((e, i) => {
          const video = videoSeguro(e.video_url);
          const linea = prescripcion(e);
          return (
            <li
              key={i}
              className="rounded-[var(--radius-control)] bg-hueso/60 p-3"
            >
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
              {linea && (
                <p className="cifra mt-0.5 text-sm text-tinta">{linea}</p>
              )}
              {e.notas && (
                <p className="mt-1 text-sm whitespace-pre-line text-grafito">
                  {e.notas}
                </p>
              )}
              {e.instrucciones && (
                <details className="mt-2 text-sm text-grafito">
                  <summary className="cursor-pointer text-tenue">
                    Cómo se hace
                  </summary>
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

function Caja({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8">
      <h1 className="titulo-display text-[1.75rem] leading-tight">{titulo}</h1>
      <p className="mt-2 text-grafito">{children}</p>
    </div>
  );
}
