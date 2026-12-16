import Link from "next/link";
import { CabeceraTarjeta, EnlaceTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { fechaHora, fechaSinAnio, numero } from "@/lib/formato";
import type { Contexto } from "@/lib/sesion";

const SEMANAS = 6;
const ENTRENOS = 5;

/** Del 1 al 5: el número con un punto de color (bajo, medio, alto) y el texto al lado, nunca solo el color. */
function Nota({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  const color = valor <= 2 ? "bg-peligro" : valor === 3 ? "bg-aviso" : "bg-exito";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`size-1.5 rounded-full ${color}`} />
      <span className="cifra">{valor}</span>
      <span className="sr-only">de 5 en {etiqueta}</span>
    </span>
  );
}

/**
 * Lo que el alumno registra desde su app: la revisión de cada semana y los entrenos que apuntó él.
 * Solo aparece si tiene la app conectada o ya mandó algo.
 */
export async function LoQueCuenta({
  supabase,
  alumnoId,
  nombre,
  conectado,
}: {
  supabase: Contexto["supabase"];
  alumnoId: string;
  nombre: string;
  conectado: boolean;
}) {
  const [{ data: revisiones }, { data: entrenos }] = await Promise.all([
    supabase
      .from("revisiones_semanales")
      .select("id, semana, sueno, alimentacion, energia, peso_kg, comentario")
      .eq("alumno_id", alumnoId)
      .order("semana", { ascending: false })
      .limit(SEMANAS),
    supabase
      .from("sesiones")
      .select("id, estado, programada_para, completada_en, comentario_alumno, plan_dia_id")
      .eq("alumno_id", alumnoId)
      .eq("registrada_por_alumno", true)
      .order("programada_para", { ascending: false })
      .limit(ENTRENOS),
  ]);
  const semanas = revisiones ?? [];
  const sesiones = entrenos ?? [];
  if (!conectado && !semanas.length && !sesiones.length) return null;

  const idsDias = [...new Set(sesiones.flatMap((s) => (s.plan_dia_id ? [s.plan_dia_id] : [])))];
  const { data: dias } = idsDias.length ? await supabase.from("plan_dias").select("id, nombre").in("id", idsDias) : { data: [] };
  const nombreDia = new Map((dias ?? []).map((d) => [d.id, d.nombre]));

  return (
    <Tarjeta className="mb-4 overflow-hidden">
      <section aria-labelledby="titulo-lo-que-cuenta">
        <CabeceraTarjeta
          id="titulo-lo-que-cuenta"
          titulo={`Lo que cuenta ${nombre}`}
          accion={sesiones.length > 0 && <EnlaceTarjeta href={`/sesiones?alumno=${alumnoId}`}>Sesiones</EnlaceTarjeta>}
        />
        <div className="grid gap-px bg-linea md:grid-cols-2">
          <div className="bg-superficie p-4">
            <h3 className="text-sm font-semibold">Revisión semanal</h3>
            {semanas.length ? (
              <ul className="mt-2 divide-y divide-linea">
                {semanas.map((r) => (
                  <li key={r.id} className="py-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="w-20 shrink-0 text-tenue">Sem. {fechaSinAnio(r.semana)}</span>
                      <span className="inline-flex items-center gap-1 text-grafito">Sueño <Nota valor={r.sueno} etiqueta="sueño" /></span>
                      <span className="inline-flex items-center gap-1 text-grafito">Comida <Nota valor={r.alimentacion} etiqueta="alimentación" /></span>
                      <span className="inline-flex items-center gap-1 text-grafito">Energía <Nota valor={r.energia} etiqueta="energía" /></span>
                      {r.peso_kg !== null && <span className="cifra text-grafito">{numero(r.peso_kg)} kg</span>}
                    </div>
                    {r.comentario && <p className="mt-1 whitespace-pre-line text-grafito">{r.comentario}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-tenue">
                {nombre} aún no envía ninguna. Desde su app, en «Tu semana», cuenta cómo durmió, comió y se sintió.
              </p>
            )}
          </div>
          <div className="bg-superficie p-4">
            <h3 className="text-sm font-semibold">Entrenos que registró</h3>
            {sesiones.length ? (
              <ul className="mt-2 divide-y divide-linea">
                {sesiones.map((s) => (
                  <li key={s.id} className="py-2.5 text-sm">
                    <Link href={`/sesiones/${s.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:underline">
                      <span className="font-medium">{(s.plan_dia_id && nombreDia.get(s.plan_dia_id)) || "Entreno"}</span>
                      <span className="text-tenue">
                        {s.estado === "completada" && s.completada_en ? fechaHora(s.completada_en) : "En curso"}
                      </span>
                    </Link>
                    {s.comentario_alumno && <p className="mt-1 whitespace-pre-line text-grafito">{s.comentario_alumno}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-tenue">Cuando {nombre} apunte su entreno desde la app, aparece aquí y en Sesiones.</p>
            )}
          </div>
        </div>
      </section>
    </Tarjeta>
  );
}
