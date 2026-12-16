import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { CabeceraTarjeta, Lista, Tarjeta } from "@/components/ui/tarjeta";
import { diasParaVencer, montoTexto, textoVencimiento } from "@/lib/cuotas";

export type CuotaPorCobrar = {
  id: string;
  alumno_id: string;
  concepto: string;
  monto: number;
  moneda: string;
  vence_el: string;
  alumno: { nombres: string; apellidos: string } | null;
};

/** Cuotas vencidas y las que vencen en los próximos 7 días, con enlace a la ficha del alumno. Solo aparece si hay alguna. */
export function PorCobrar({
  cuotas,
  hoy,
}: {
  cuotas: CuotaPorCobrar[];
  hoy: string;
}) {
  if (!cuotas.length) return null;
  const vencidas = cuotas.filter(
    (c) => diasParaVencer(c.vence_el, hoy) < 0,
  ).length;
  return (
    <Tarjeta className="mt-3 overflow-hidden sm:mt-4">
      <section aria-labelledby="titulo-por-cobrar">
        <CabeceraTarjeta
          id="titulo-por-cobrar"
          titulo={`Por cobrar · ${cuotas.length}`}
          accion={
            vencidas ? (
              <span className="text-xs text-peligro">
                {vencidas === 1 ? "1 vencida" : `${vencidas} vencidas`}
              </span>
            ) : undefined
          }
        />
        <Lista>
          {cuotas.map((c) => {
            const dias = diasParaVencer(c.vence_el, hoy);
            return (
              <li key={c.id}>
                <Link
                  href={`/alumnos/${c.alumno_id}#cuotas`}
                  className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-hueso/40"
                >
                  <Avatar
                    id={c.alumno_id}
                    nombres={c.alumno?.nombres ?? "?"}
                    apellidos={c.alumno?.apellidos ?? ""}
                    tamano="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {c.alumno
                        ? `${c.alumno.nombres} ${c.alumno.apellidos}`
                        : "Alumno"}
                    </span>
                    <span
                      className={`block truncate text-xs ${dias < 0 ? "text-peligro" : dias <= 3 ? "text-aviso" : "text-tenue"}`}
                    >
                      {c.concepto} · {textoVencimiento(c.vence_el, hoy)}
                    </span>
                  </span>
                  <span className="cifra shrink-0 text-sm">
                    {montoTexto(c.monto, c.moneda)}
                  </span>
                </Link>
              </li>
            );
          })}
        </Lista>
      </section>
    </Tarjeta>
  );
}
