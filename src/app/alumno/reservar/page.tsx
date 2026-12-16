import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarCheck } from "lucide-react";
import { BotonAccion } from "@/components/ui/boton-accion";
import { Pulso } from "@/components/ui/movimiento";
import { agruparPorDia, diaLegible, horaEn } from "@/lib/reservas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiPlanHoy, MisTurnos } from "@/lib/supabase/tipos-bd";
import { cancelarReserva, reservarTurno } from "./acciones";

export const metadata: Metadata = { title: "Reservar" };

/** El alumno elige su turno entre las horas libres de su entrenador (próximos 14 días). */
export default function PaginaReservar({
  searchParams,
}: PageProps<"/alumno/reservar">) {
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
  searchParams: PageProps<"/alumno/reservar">["searchParams"];
}) {
  const { alumno } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/alumno/ingresar");

  // Con varios entrenadores, ?alumno= dice para cuál; sin él, el primero.
  const { data: entradas } = await supabase.rpc("mi_plan_de_hoy");
  const lista = (entradas ?? []) as MiPlanHoy[];
  const elegido = lista.find((e) => e.alumno_id === alumno) ?? lista[0];
  if (!elegido) redirect("/alumno");

  const { data, error } = await supabase.rpc("mis_turnos", {
    p_alumno_id: elegido.alumno_id,
  });
  const datos = data as MisTurnos | null;

  return (
    <section aria-labelledby="titulo-reservar">
      <p className="etiqueta">
        {lista.length > 1 ? `Con ${elegido.espacio}` : "Reservas"}
      </p>
      <h1
        id="titulo-reservar"
        className="titulo-display mt-1 text-[2rem] leading-tight"
      >
        Elige tu turno
      </h1>
      {error || !datos ? (
        <Nota>
          Las reservas todavía no están disponibles. Vuelve a intentarlo más
          tarde.
        </Nota>
      ) : !datos.abierto ? (
        <Nota>
          Tu entrenador todavía no abre horas para reservar. Cuando lo haga,
          aparecerán aquí.
        </Nota>
      ) : (
        <Turnos datos={datos} alumnoId={elegido.alumno_id} />
      )}
    </section>
  );
}

function Turnos({ datos, alumnoId }: { datos: MisTurnos; alumnoId: string }) {
  const zona = datos.zona_horaria;
  const mias = datos.reservas.filter((r) => r.mia).length;
  const lleno = mias >= datos.maximo;
  const nombreDe = new Map(datos.entrenadores.map((e) => [e.id, e.nombre]));
  const varios = datos.entrenadores.length > 1;
  const dias = agruparPorDia(datos.turnos, zona);

  return (
    <div className="mt-4 space-y-6">
      <p className="text-sm text-grafito">
        Reserva con al menos 3 horas de anticipación. Puedes tener hasta{" "}
        {datos.maximo} reservas por venir y cancelarlas hasta 3 horas antes.
      </p>

      {datos.reservas.length > 0 && (
        <div className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
          <h2 className="border-b border-linea p-4 text-sm font-semibold">
            Tus próximas citas
          </h2>
          <ul className="divide-y divide-linea">
            {datos.reservas.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <CalendarCheck
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-exito"
                  />
                  <div>
                    <p className="font-medium first-letter:uppercase">
                      {diaLegible(r.inicia_en, zona)}
                    </p>
                    <p className="cifra text-sm text-tenue">
                      {horaEn(r.inicia_en, zona)} a {horaEn(r.termina_en, zona)}
                      {r.entrenador && ` · con ${r.entrenador}`}
                    </p>
                  </div>
                </div>
                {r.cancelable && (
                  <BotonAccion
                    accion={cancelarReserva.bind(null, r.id)}
                    textoPendiente="Cancelando…"
                    className="h-9"
                    confirmacion={{
                      titulo: "¿Cancelar esta reserva?",
                      texto: `Se libera tu turno del ${diaLegible(r.inicia_en, zona)} a las ${horaEn(r.inicia_en, zona)} y tu entrenador recibe el aviso.`,
                      textoConfirmar: "Cancelar reserva",
                    }}
                  >
                    Cancelar
                  </BotonAccion>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {lleno ? (
        <Nota>
          Ya tienes {datos.maximo} reservas por venir. Cuando entrenes o
          canceles una, podrás reservar otra.
        </Nota>
      ) : dias.length === 0 ? (
        <Nota>
          No quedan turnos libres en los próximos 14 días. Escríbele a tu
          entrenador para buscar otra hora.
        </Nota>
      ) : (
        <ol className="space-y-4">
          {dias.map((d) => (
            <li
              key={d.dia}
              className="rounded-[var(--radius-tarjeta)] bg-superficie p-4 ring-1 ring-linea"
            >
              <h2 className="text-sm font-semibold first-letter:uppercase">
                {d.etiqueta}
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {d.turnos.map((t) => {
                  const entrenador = nombreDe.get(t.entrenador_id);
                  return (
                    <li key={`${t.entrenador_id}-${t.inicia_en}`}>
                      <BotonAccion
                        accion={reservarTurno.bind(
                          null,
                          alumnoId,
                          t.entrenador_id,
                          t.inicia_en,
                        )}
                        textoPendiente="Reservando…"
                        className="h-9 px-3"
                        confirmacion={{
                          titulo: "¿Reservar este turno?",
                          texto: `${d.etiqueta}, de ${horaEn(t.inicia_en, zona)} a ${horaEn(t.termina_en, zona)}${entrenador ? `, con ${entrenador}` : ""}. Le llega el aviso a tu entrenador.`,
                          textoConfirmar: "Reservar",
                        }}
                      >
                        <span className="cifra">
                          {horaEn(t.inicia_en, zona)}
                        </span>
                        {varios && entrenador && (
                          <span className="text-tenue">
                            {" "}
                            · {entrenador.split(" ")[0]}
                          </span>
                        )}
                      </BotonAccion>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 rounded-[var(--radius-tarjeta)] bg-superficie p-5 text-sm text-grafito ring-1 ring-linea">
      {children}
    </p>
  );
}
