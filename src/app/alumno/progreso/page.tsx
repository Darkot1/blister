import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, TrendingDown, TrendingUp } from "lucide-react";
import { LineaTendencia } from "@/components/datos/linea-tendencia";
import { Pulso } from "@/components/ui/movimiento";
import { miProgreso } from "@/lib/entrenamiento/progreso";
import { fechaCorta, fechaSinAnio, numero } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MiPlanHoy } from "@/lib/supabase/tipos-bd";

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

type Datos = NonNullable<Awaited<ReturnType<typeof miProgreso>>>;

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

function Constancia({ datos }: { datos: Datos }) {
  const ultimas = datos.semanas.slice(-8);
  const maximo = Math.max(1, ...ultimas.map((s) => s.valor));
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <dl className="grid grid-cols-3 gap-3">
        <Cifra etiqueta="Entrenos" valor={datos.total} />
        <Cifra etiqueta="Últimos 30 días" valor={datos.ultimos30} />
        <Cifra
          etiqueta={datos.racha === 1 ? "Semana seguida" : "Semanas seguidas"}
          valor={datos.racha}
        />
      </dl>
      <figure className="mt-5">
        <figcaption className="text-xs text-tenue">
          Entrenos por semana
        </figcaption>
        <ol className="mt-2 grid h-20 grid-cols-8 items-end gap-2">
          {ultimas.map((s, i) => (
            <li
              key={s.lunes}
              className="flex h-full flex-col items-center justify-end gap-1"
              title={`Semana del ${fechaSinAnio(s.lunes)}: ${s.valor}`}
            >
              <span className="cifra text-[0.6875rem] text-grafito">
                {s.valor || ""}
              </span>
              <span
                className={`w-full rounded-t-[2px] ${!s.valor ? "h-px bg-linea" : i === ultimas.length - 1 ? "bg-acento" : "bg-tinta/80"}`}
                style={
                  s.valor
                    ? { height: `${(s.valor / maximo) * 70}%` }
                    : undefined
                }
              />
              <span className="sr-only">
                Semana del {fechaSinAnio(s.lunes)}: {s.valor}{" "}
                {s.valor === 1 ? "entreno" : "entrenos"}
              </span>
            </li>
          ))}
        </ol>
      </figure>
    </div>
  );
}

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div>
      <dt className="text-xs text-tenue">{etiqueta}</dt>
      <dd className="cifra text-2xl">{valor}</dd>
    </div>
  );
}

/** Los ejercicios que más ha hecho, con su fuerza estimada (1RM) del primer registro al último. */
function Ejercicios({ ejercicios }: { ejercicios: Datos["ejercicios"] }) {
  const lista = ejercicios.filter((e) => e.unoRMActual !== null).slice(0, 8);
  if (!lista.length) return null;
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
      <div className="border-b border-linea p-5">
        <h2 className="text-sm font-semibold">Tu fuerza por ejercicio</h2>
        <p className="text-sm text-tenue">
          El peso que podrías levantar una vez, estimado con tu mejor serie de
          cada día.
        </p>
      </div>
      <ul className="divide-y divide-linea">
        {lista.map((e) => {
          const cambio =
            e.unoRMInicial && e.unoRMActual
              ? ((e.unoRMActual - e.unoRMInicial) / e.unoRMInicial) * 100
              : null;
          return (
            <li
              key={e.ejercicioId}
              className="flex items-center justify-between gap-3 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{e.nombre}</p>
                <p className="cifra text-xs text-tenue">
                  {e.ultimaMejor.pesoKg !== null
                    ? `Última vez: ${numero(e.ultimaMejor.pesoKg)} kg × ${e.ultimaMejor.reps ?? "—"}`
                    : `${e.sesiones} ${e.sesiones === 1 ? "vez" : "veces"}`}
                  {" · "}
                  {fechaCorta(e.ultimaFecha)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <LineaTendencia
                  valores={e.serie.map((p) => p.valor)}
                  etiqueta={`Fuerza estimada en ${e.nombre}`}
                  className="hidden sm:block"
                />
                <div className="text-right">
                  <p className="cifra text-lg leading-none">
                    {numero(e.unoRMActual)} kg
                  </p>
                  {cambio !== null && Math.abs(cambio) >= 0.5 && (
                    <p
                      className={`cifra mt-1 inline-flex items-center gap-0.5 text-xs ${cambio > 0 ? "text-exito" : "text-tenue"}`}
                    >
                      {cambio > 0 ? (
                        <TrendingUp aria-hidden className="size-3" />
                      ) : (
                        <TrendingDown aria-hidden className="size-3" />
                      )}
                      {cambio > 0 ? "+" : ""}
                      {numero(cambio, 0)} % desde el inicio
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PesoCorporal({ peso }: { peso: Datos["peso"] }) {
  if (!peso.length) return null;
  const inicial = peso[0];
  const actual = peso.at(-1)!;
  const diferencia = actual.valor - inicial.valor;
  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div>
        <h2 className="text-sm font-semibold">Tu peso</h2>
        <p className="text-sm text-tenue">
          {peso.length > 1
            ? `${diferencia > 0 ? "+" : ""}${numero(diferencia)} kg desde el ${fechaCorta(inicial.fecha)}`
            : `Anotado el ${fechaCorta(actual.fecha)}`}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <LineaTendencia
          valores={peso.map((p) => p.valor)}
          etiqueta="Tu peso en el tiempo"
        />
        <p className="cifra text-lg">{numero(actual.valor)} kg</p>
      </div>
    </div>
  );
}
