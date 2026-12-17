import { CheckCircle2, LineChart, MessageSquareText, Wallet } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import type { MiCuota, MiPlanHoy } from "@/lib/supabase/tipos-bd";
import { hoyLocal } from "@/lib/calendario";
import { montoTexto, textoVencimiento } from "@/lib/cuotas";
import { fechaCorta } from "@/lib/formato";

/** Recordatorio de la revisión semanal: pendiente o ya enviada (se puede corregir hasta el domingo). */
export function RevisionSemana({ entrada, varios }: { entrada: MiPlanHoy; varios: boolean }) {
  const href = varios ? `/alumno/revision?alumno=${entrada.alumno_id}` : "/alumno/revision";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito">
          {entrada.revision_semana ? <CheckCircle2 className="size-4 text-exito" /> : <MessageSquareText className="size-4" />}
        </span>
        <div>
          <p className="text-sm font-semibold">Tu semana</p>
          <p className="text-sm text-tenue">
            {entrada.revision_semana ? "Ya le contaste a tu entrenador cómo te fue." : "Cuéntale a tu entrenador cómo dormiste, comiste y te sentiste."}
          </p>
        </div>
      </div>
      <EnlaceBoton href={href} variante={entrada.revision_semana ? "secundario" : "placa"} className="h-9">
        {entrada.revision_semana ? "Corregir" : "Contar mi semana"}
      </EnlaceBoton>
    </div>
  );
}

/** Entrada a su progreso: constancia, fuerza por ejercicio y peso. */
export function EnlaceProgreso({ entrada, varios }: { entrada: MiPlanHoy; varios: boolean }) {
  const href = varios ? `/alumno/progreso?alumno=${entrada.alumno_id}` : "/alumno/progreso";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito">
          <LineChart className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">Tu progreso</p>
          <p className="text-sm text-tenue">Cuántas semanas llevas, cómo sube tu fuerza y tu peso.</p>
        </div>
      </div>
      <EnlaceBoton href={href} variante="secundario" className="h-9">
        Ver mi progreso
      </EnlaceBoton>
    </div>
  );
}

/** Lo que tiene por pagar, la más próxima primero; las vencidas se marcan. Se paga al entrenador, no aquí. */
export function MisCuotas({ cuotas, varios }: { cuotas: MiCuota[]; varios: boolean }) {
  const hoy = hoyLocal();
  return (
    <section aria-labelledby="mis-cuotas" className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
      <div className="flex items-center gap-3 border-b border-linea p-5">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito">
          <Wallet className="size-4" />
        </span>
        <div>
          <h2 id="mis-cuotas" className="text-sm font-semibold">
            Tus pagos
          </h2>
          <p className="text-sm text-tenue">Lo que tienes por pagarle a tu entrenador.</p>
        </div>
      </div>
      <ul className="divide-y divide-linea">
        {cuotas.map((c) => (
          <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-5 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {c.concepto}
                {varios && <span className="text-tenue"> · {c.espacio}</span>}
              </p>
              <p className={`text-xs ${c.vencida ? "text-peligro" : "text-tenue"}`}>
                {textoVencimiento(c.vence_el, hoy)} · {fechaCorta(c.vence_el)}
              </p>
            </div>
            <p className="cifra text-sm">{montoTexto(c.monto, c.moneda)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
