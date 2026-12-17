import { fechaSinAnio } from "@/lib/formato";
import type { Datos } from "./datos";

export function Constancia({ datos }: { datos: Datos }) {
  const ultimas = datos.semanas.slice(-8);
  const maximo = Math.max(1, ...ultimas.map((s) => s.valor));
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <dl className="grid grid-cols-3 gap-3">
        <Cifra etiqueta="Entrenos" valor={datos.total} />
        <Cifra etiqueta="Últimos 30 días" valor={datos.ultimos30} />
        <Cifra
          etiqueta={datos.racha === 1 ? "Semana seguida" : "Semanas seguidas"}
          valor={datos.racha}
        />
      </dl>
      <figure className="mt-5">
        <figcaption className="text-xs text-tenue">
          Entrenos por semana
        </figcaption>
        <ol className="mt-2 grid h-20 grid-cols-8 items-end gap-2">
          {ultimas.map((s, i) => (
            <li
              key={s.lunes}
              className="flex h-full flex-col items-center justify-end gap-1"
              title={`Semana del ${fechaSinAnio(s.lunes)}: ${s.valor}`}
            >
              <span className="cifra text-[0.6875rem] text-grafito">
                {s.valor || ""}
              </span>
              <span
                className={`w-full rounded-t-[2px] ${!s.valor ? "h-px bg-linea" : i === ultimas.length - 1 ? "bg-acento" : "bg-tinta/80"}`}
                style={
                  s.valor
                    ? { height: `${(s.valor / maximo) * 70}%` }
                    : undefined
                }
              />
              <span className="sr-only">
                Semana del {fechaSinAnio(s.lunes)}: {s.valor}{" "}
                {s.valor === 1 ? "entreno" : "entrenos"}
              </span>
            </li>
          ))}
        </ol>
      </figure>
    </div>
  );
}

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div>
      <dt className="text-xs text-tenue">{etiqueta}</dt>
      <dd className="cifra text-2xl">{valor}</dd>
    </div>
  );
}
