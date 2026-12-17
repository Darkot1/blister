import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { POR_PAGINA, Paginacion, leerPagina } from "@/components/ui/paginacion";
import { Tarjeta, Vacio } from "@/components/ui/tarjeta";
import { planesActivos, type PlanActivo } from "@/lib/entrenamiento/planes";
import { obtenerContexto } from "@/lib/sesion";
import { DiasRutina, EmpezarSiguiente } from "./empezar";
import type { Alumno } from "./parametros";

/** Alumnos con rutina activa: una fila cada uno, con el día que le toca listo para empezar. */
export async function ListaEmpezar({
  alumnos,
  pagina: paginaParametro,
  url,
  q,
}: {
  alumnos: Alumno[];
  pagina: string | string[] | undefined;
  url: (cambios: { pagina?: number }) => string;
  q: string;
}) {
  if (!alumnos.length) {
    return (
      <Vacio
        icono={<ListChecks aria-hidden className="size-5" />}
        titulo={q ? "Nadie coincide con la búsqueda" : "Nadie tiene rutina activa"}
        texto={q ? "Prueba con otro nombre o con el nombre de la rutina." : "Asigna una rutina a un alumno para empezar sesiones sin agendarlas."}
        accion={!q ? <EnlaceBoton href="/entrenamiento" variante="secundario">Ir a rutinas</EnlaceBoton> : undefined}
      />
    );
  }
  const pagina = leerPagina(paginaParametro, alumnos.length, POR_PAGINA);
  const enPagina = alumnos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const { supabase } = await obtenerContexto();
  const planes = await planesActivos(supabase, enPagina.map((a) => a.id));
  return (
    <Tarjeta className="overflow-visible">
      <p className="border-b border-linea px-5 py-2.5 text-xs text-tenue">
        Empieza ahora, sin agendar. Va propuesto el día que le toca; la flecha abre los demás.
      </p>
      <ul className="divide-y divide-linea">
        {enPagina.map((a) => {
          const plan = planes.get(a.id);
          const nombre = `${a.nombres} ${a.apellidos}`;
          return (
            <li key={a.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />
              <span className="min-w-0 flex-1">
                <Link href={`/sesiones?alumno=${a.id}`} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                  {nombre}
                </Link>
                <span className="block truncate text-xs text-tenue">{plan?.nombre ?? "Sin rutina activa"}</span>
              </span>
              {plan?.dias.length ? (
                <EmpezarSiguiente dias={plan.dias} siguienteId={plan.siguienteDiaId} alumno={nombre} />
              ) : (
                plan && (
                  <Link href={`/entrenamiento/planes/${plan.id}`} className="shrink-0 text-sm font-medium underline underline-offset-2 hover:no-underline">
                    Rutina sin días
                  </Link>
                )
              )}
            </li>
          );
        })}
      </ul>
      <Paginacion pagina={pagina} total={alumnos.length} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
    </Tarjeta>
  );
}

/** Días de la rutina activa, listos para empezar; sin rutina, cómo conseguir una. */
export function Rutina({ alumnoId, plan }: { alumnoId: string; plan: PlanActivo | null }) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <p className="etiqueta mb-2">Empezar ahora</p>
      {plan?.dias.length ? (
        <DiasRutina dias={plan.dias} siguienteId={plan.siguienteDiaId} destacar="primario" />
      ) : (
        <p className="text-sm text-tenue">
          {plan ? "Su rutina no tiene días todavía." : "Asígnale una rutina para empezar sesiones sin agendarlas."}{" "}
          <Link href={plan ? `/entrenamiento/planes/${plan.id}` : `/alumnos/${alumnoId}`} className="inline-flex items-center gap-1 font-medium text-tinta underline underline-offset-2 hover:no-underline">
            <ListChecks aria-hidden className="size-3.5" /> {plan ? "Abrir rutina" : "Asignar rutina"}
          </Link>
        </p>
      )}
    </div>
  );
}
