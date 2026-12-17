import { LineaTendencia } from "@/components/datos/linea-tendencia";
import { fechaCorta, numero } from "@/lib/formato";
import type { Datos } from "./datos";

export function PesoCorporal({ peso }: { peso: Datos["peso"] }) {
  if (!peso.length) return null;
  const inicial = peso[0];
  const actual = peso.at(-1)!;
  const diferencia = actual.valor - inicial.valor;
  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea">
      <div>
        <h2 className="text-sm font-semibold">Tu peso</h2>
        <p className="text-sm text-tenue">
          {peso.length > 1
            ? `${diferencia > 0 ? "+" : ""}${numero(diferencia)} kg desde el ${fechaCorta(inicial.fecha)}`
            : `Anotado el ${fechaCorta(actual.fecha)}`}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <LineaTendencia
          valores={peso.map((p) => p.valor)}
          etiqueta="Tu peso en el tiempo"
        />
        <p className="cifra text-lg">{numero(actual.valor)} kg</p>
      </div>
    </div>
  );
}
