import Link from "next/link";
import { partesLocales } from "@/lib/calendario";
import { ETIQUETA_TIPO_CITA, fechaSinAnio, hora } from "@/lib/formato";
import { InsigniaCita } from "./estado-cita";

export type CitaResumen = { id: string; alumno_id: string; tipo: string; estado: string; inicia_en: string };

/** Fila de cita para listas del panel: hora, alumno y estado; lleva a su semana en el calendario. */
export function FilaCita({ cita, alumno, conFecha = false }: { cita: CitaResumen; alumno?: string; conFecha?: boolean }) {
  const fecha = partesLocales(cita.inicia_en).fecha;
  const tachada = cita.estado === "no_asistio";
  return (
    <li>
      <Link
        href={`/calendario?semana=${fecha}`}
        className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40 sm:px-5"
      >
        <span className="cifra text-[0.8rem] whitespace-nowrap text-grafito">
          {conFecha ? fechaSinAnio(fecha) : hora(cita.inicia_en)}
        </span>
        <span className="min-w-0">
          <span className={`block truncate text-sm ${tachada ? "text-tenue line-through" : "font-medium"}`}>{alumno ?? "Alumno"}</span>
          <span className="block truncate text-xs text-tenue">
            {conFecha && <span className="cifra">{hora(cita.inicia_en)} · </span>}
            {ETIQUETA_TIPO_CITA[cita.tipo] ?? cita.tipo}
          </span>
        </span>
        <InsigniaCita estado={cita.estado} />
      </Link>
    </li>
  );
}
