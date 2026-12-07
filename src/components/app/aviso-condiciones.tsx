import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { ETIQUETA_NIVEL, type AvisoEjercicio, type CondicionAviso, type NivelCondicion } from "@/lib/condiciones";

const TEXTO: Record<NivelCondicion, string> = { aviso: "text-aviso", peligro: "text-peligro" };
const BORDE: Record<NivelCondicion, string> = {
  aviso: "border-aviso/30 border-l-aviso bg-aviso/[0.06]",
  peligro: "border-peligro/30 border-l-peligro bg-peligro/[0.05]",
};
const MARCA: Record<NivelCondicion, string> = { aviso: "bg-aviso", peligro: "bg-peligro" };

/**
 * Aviso discreto en la fila de un ejercicio: qué condición activa del alumno toca y por qué músculos.
 * Informa, no bloquea: la decisión es del entrenador.
 */
export function AvisoEjercicioCondicion({
  avisos,
  nombreMusculo,
  className = "",
}: {
  avisos: AvisoEjercicio[];
  nombreMusculo: (slug: string) => string;
  className?: string;
}) {
  if (!avisos.length) return null;
  const nivel = avisos[0].condicion.nivel;
  return (
    <p className={`flex items-start gap-1.5 text-xs ${TEXTO[nivel]} ${className}`}>
      <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
      <span className="min-w-0">
        <span className="sr-only">{ETIQUETA_NIVEL[nivel]}: </span>
        {avisos.map((a, i) => (
          <span key={a.condicion.id}>
            {i > 0 && " · "}
            <span className="font-medium">{a.condicion.etiqueta}</span>
            <span className="text-grafito"> — carga {a.musculos.slice(0, 3).map(nombreMusculo).join(", ").toLowerCase()}</span>
          </span>
        ))}
      </span>
    </p>
  );
}

/** Franja con las condiciones activas del alumno, sobre lo que se le prescribe. */
export function ResumenCondiciones({
  alumno,
  condiciones,
  href,
  className = "",
}: {
  alumno: string;
  condiciones: CondicionAviso[];
  /** Enlace a la ficha del alumno, donde se editan. */
  href?: string;
  className?: string;
}) {
  if (!condiciones.length) return null;
  const nivel: NivelCondicion = condiciones.some((c) => c.nivel === "peligro") ? "peligro" : "aviso";
  const sinZona = condiciones.some((c) => c.musculos.length === 0);
  return (
    <div role="note" className={`rounded-[var(--radius-control)] border border-l-[3px] px-3.5 py-2.5 text-sm ${BORDE[nivel]} ${className}`}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <TriangleAlert aria-hidden className={`size-4 shrink-0 ${TEXTO[nivel]}`} />
        <span className="font-semibold">
          {condiciones.length === 1 ? `${alumno} tiene una condición activa` : `${alumno} tiene ${condiciones.length} condiciones activas`}
        </span>
        {href && (
          <Link href={href} className="text-xs text-tenue underline decoration-linea-fuerte underline-offset-2 hover:text-tinta">
            Ver en su ficha
          </Link>
        )}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {condiciones.map((c) => (
          <li key={c.id} title={c.descripcion} className="inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] bg-superficie px-2 text-xs font-medium ring-1 ring-linea">
            <span aria-hidden className={`size-1.5 rounded-[1px] ${MARCA[c.nivel]}`} />
            {c.etiqueta}
            <span className="sr-only">: {c.descripcion} ({ETIQUETA_NIVEL[c.nivel].toLowerCase()})</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-tenue">
        Los ejercicios que cargan estas zonas llevan un aviso.{sinZona ? " Las que no tienen zona no se pueden cruzar con los ejercicios." : ""}
      </p>
    </div>
  );
}
