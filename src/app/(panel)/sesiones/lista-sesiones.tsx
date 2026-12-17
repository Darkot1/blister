import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { FilaSesion } from "@/lib/entrenamiento/sesiones";
import { etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { hora, numero } from "@/lib/formato";

const ESTADO: Record<string, { texto: string; punto: string }> = {
  programada: { texto: "Por hacer", punto: "ring-1 ring-inset ring-tenue" },
  en_curso: { texto: "En curso", punto: "bg-acento" },
  completada: { texto: "Hecha", punto: "bg-exito" },
  cancelada: { texto: "Cancelada", punto: "bg-tenue/60" },
  omitida: { texto: "No asistió", punto: "bg-aviso" },
};

export function ListaSesiones({ sesiones, vacio = "Sin sesiones todavía." }: { sesiones: FilaSesion[]; vacio?: string }) {
  if (!sesiones.length) return <p className="px-4 py-4 text-sm text-tenue sm:px-5">{vacio}</p>;
  return (
    <ul className="divide-y divide-linea">
      {sesiones.map((s) => {
        const estado = ESTADO[s.estado] ?? { texto: s.estado, punto: "bg-tenue/60" };
        return (
          <li key={s.id}>
            <Link
              href={`/sesiones/${s.id}`}
              className={`grid grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-3 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40 sm:px-5 ${
                s.estado === "en_curso" ? "muesca bg-hueso/60" : ""
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{s.dia ?? "Sesión libre"}</span>
                <span className="cifra block truncate text-xs text-tenue">
                  {s.fecha ? `${etiquetaDiaLarga(partesLocales(s.fecha).fecha)}, ${hora(s.fecha)}` : "Sin fecha"}
                  {s.rpe !== null && ` · RPE ${numero(s.rpe)}`}
                </span>
              </span>
              <span
                className={`inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] px-2 text-xs font-medium ${
                  s.estado === "en_curso" ? "bg-tinta text-sobre-tinta" : "bg-hueso"
                }`}
              >
                <span aria-hidden className={`size-1.5 rounded-[1px] ${estado.punto}`} />
                {s.estado === "en_curso" ? "Continuar" : estado.texto}
              </span>
              <ChevronRight aria-hidden className="size-4 text-tenue" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
