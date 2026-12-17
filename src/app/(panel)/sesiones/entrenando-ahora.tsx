import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import type { FilaSesion } from "@/lib/entrenamiento/sesiones";
import type { Alumno } from "./parametros";

/** Solo aparece si alguien está entrenando: lo urgente, separado del resto y con su "Continuar". */
export function EntrenandoAhora({ sesiones, alumnoDe }: { sesiones: FilaSesion[]; alumnoDe: Map<string, Alumno> }) {
  return (
    <Tarjeta className="muesca mb-6 overflow-hidden">
      <section aria-labelledby="entrenando-ahora">
        <CabeceraTarjeta
          id="entrenando-ahora"
          titulo={
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-1.5 bg-acento" />
              Entrenando ahora
            </span>
          }
        />
        <ul className="divide-y divide-linea">
          {sesiones.map((s) => {
            const a = alumnoDe.get(s.alumnoId);
            return (
              <li key={s.id}>
                <Link href={`/sesiones/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-hueso/40">
                  {a && <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a ? `${a.nombres} ${a.apellidos}` : "Alumno"}</span>
                    <span className="block truncate text-xs text-tenue">{s.dia ?? "Sesión libre"}</span>
                  </span>
                  <span className="inline-flex h-8 items-center rounded-[var(--radius-control)] bg-tinta px-3 text-sm font-semibold text-sobre-tinta">
                    Continuar
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </Tarjeta>
  );
}
