import { horaLegible, textoHora } from "@/lib/reservas";
import type { ResumenSemana } from "./modelo";

/** Lo que verán los alumnos, con el último turno de cada día. */
export function ResumenTurnos({ dias, total, duracion, conSobra }: { dias: ResumenSemana["dias"]; total: number; duracion: number; conSobra: boolean }) {
  return (
        <div>
      <h3 className="text-sm font-semibold">
        {total ? `${total} turnos a la semana` : "Todavía no abres horas"}
      </h3>
      {total === 0 && (
        <p className="mt-1 text-sm text-tenue">Mientras no haya ninguna, tus alumnos no ven la opción de reservar.</p>
      )}
      <ul className="mt-2 space-y-1.5 text-sm">
        {dias
          .filter((d) => d.bloques.length > 0)
          .map((d) => (
            <li key={d.valor} className="flex flex-wrap gap-x-2">
              <span className="w-20 shrink-0 font-medium">{d.nombre}</span>
              <span className="min-w-0 flex-1 text-grafito">
                {d.bloques
                  .map((b) =>
                    b.turnos.length
                      ? `${horaLegible(b.desde)} a ${horaLegible(b.hasta)}: ${b.turnos.length} ${b.turnos.length === 1 ? "turno" : "turnos"}, el último a las ${horaLegible(textoHora(b.turnos.at(-1)!))}`
                      : `${horaLegible(b.desde)} a ${horaLegible(b.hasta)}: no alcanza para un turno`,
                  )
                  .join(" · ")}
              </span>
            </li>
          ))}
      </ul>
      {conSobra && (
        <p className="mt-2 text-xs text-aviso">
          Las horas en amarillo no alcanzan para un turno completo de {duracion} minutos, así que nadie podrá reservarlas.
          Tócalas para quitarlas, o toca la hora siguiente para completar el turno.
        </p>
      )}
    </div>
  );
}
