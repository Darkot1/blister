import { CalendarDays } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import { diaLegible, horaEn } from "@/lib/reservas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { MisTurnos } from "@/lib/supabase/tipos-bd";

/** Acceso a «Reservar» en la app del alumno, con su próxima cita. Solo aparece si su entrenador abrió horas. */
export async function ProximaReserva({
  alumnoId,
  varios,
}: {
  alumnoId: string;
  varios: boolean;
}) {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("mis_turnos", {
    p_alumno_id: alumnoId,
  });
  const datos = data as MisTurnos | null;
  if (error || !datos?.abierto) return null;

  const proxima = datos.reservas[0];
  const href = varios
    ? `/alumno/reservar?alumno=${alumnoId}`
    : "/alumno/reservar";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito"
        >
          <CalendarDays className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">Tu próximo turno</p>
          <p className="text-sm text-tenue first-letter:uppercase">
            {proxima
              ? `${diaLegible(proxima.inicia_en, datos.zona_horaria)} a las ${horaEn(proxima.inicia_en, datos.zona_horaria)}`
              : "Elige la hora en que quieres entrenar."}
          </p>
        </div>
      </div>
      <EnlaceBoton
        href={href}
        variante={proxima ? "secundario" : "placa"}
        className="h-9"
      >
        {proxima ? "Ver o reservar" : "Reservar turno"}
      </EnlaceBoton>
    </div>
  );
}
