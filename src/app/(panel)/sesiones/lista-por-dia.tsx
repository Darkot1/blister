import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { POR_PAGINA, Paginacion, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { Tarjeta, Vacio } from "@/components/ui/tarjeta";
import {
  paginaSesiones, type FilaSesion
} from "@/lib/entrenamiento/sesiones";
import { etiquetaDiaLarga, hoyLocal, partesLocales, sumarDias } from "@/lib/calendario";
import { hora, numero } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import type { Alumno } from "./parametros";

/** "Hoy", "Mañana", "Ayer" o la fecha larga. */
function etiquetaFecha(fecha: string, hoy: string) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  if (fecha === sumarDias(hoy, -1)) return "Ayer";
  return etiquetaDiaLarga(fecha);
}

/** Por hacer o hechas, en filas simples agrupadas por día (como la planilla de la semana). Paginada en la base. */
export async function ListaPorDia({
  tipo,
  buscados,
  sinCoincidencias,
  pagina: paginaParametro,
  alumnoDe,
  url,
  q,
}: {
  tipo: "por_hacer" | "hechas";
  buscados: string[] | null;
  sinCoincidencias: boolean;
  pagina: string | string[] | undefined;
  alumnoDe: Map<string, Alumno>;
  url: (cambios: { pagina?: number }) => string;
  q: string;
}) {
  const { supabase } = await obtenerContexto();
  const { filas, total, pagina } = sinCoincidencias
    ? { filas: [] as FilaSesion[], total: 0, pagina: 1 }
    : await consultarPagina((desde, hasta) => paginaSesiones(supabase, tipo, buscados, desde, hasta), paginaPedida(paginaParametro));

  if (!filas.length) {
    return (
      <Vacio
        icono={<ClipboardList aria-hidden className="size-5" />}
        titulo={q ? "Nada coincide con la búsqueda" : tipo === "hechas" ? "Aún no hay sesiones hechas" : "Nada por hacer"}
        texto={
          q
            ? "Prueba con otro nombre o con el nombre de la rutina."
            : tipo === "hechas"
              ? "Cuando termines una sesión, aparecerá aquí."
              : "No hay sesiones agendadas. Agenda una en el calendario o empieza una ahora."
        }
        accion={
          !q && tipo === "por_hacer" ? (
            <EnlaceBoton href="/sesiones?vista=empezar" variante="secundario">Empezar una</EnlaceBoton>
          ) : undefined
        }
      />
    );
  }

  const hoy = hoyLocal();
  const porDia = Map.groupBy(filas, (s) => (s.fecha ? partesLocales(s.fecha).fecha : ""));
  return (
    <Tarjeta className="overflow-hidden">
      {[...porDia].map(([fecha, sesiones]) => (
        <section key={fecha || "sin-fecha"} aria-label={fecha ? etiquetaFecha(fecha, hoy) : "Sin fecha"}>
          <p className="etiqueta flex items-center justify-between border-b border-linea bg-hueso/30 px-5 py-2 [section+section_&]:border-t">
            <span>{fecha ? etiquetaFecha(fecha, hoy) : "Sin fecha"}</span>
            <span className="cifra">{sesiones.length}</span>
          </p>
          <ul className="divide-y divide-linea">
            {sesiones.map((s) => {
              const a = alumnoDe.get(s.alumnoId);
              return (
                <li key={s.id}>
                  <Link href={`/sesiones/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-hueso/40">
                    {a && <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{a ? `${a.nombres} ${a.apellidos}` : "Alumno"}</span>
                      <span className="block truncate text-xs text-tenue">
                        {s.dia ?? "Sesión libre"}
                        {s.rpe !== null && <span className="cifra"> · RPE {numero(s.rpe)}</span>}
                      </span>
                    </span>
                    {s.fecha && <span className="cifra shrink-0 text-sm text-grafito">{hora(s.fecha)}</span>}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-tenue" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
    </Tarjeta>
  );
}
