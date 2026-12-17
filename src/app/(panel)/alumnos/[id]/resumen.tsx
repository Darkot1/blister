import { LineaTendencia } from "@/components/datos/linea-tendencia";
import { Tarjeta } from "@/components/ui/tarjeta";
import { ETIQUETA_TIPO_OBJETIVO, edad, fechaCorta, numero } from "@/lib/formato";

type Pesaje = { peso_kg: number | null; medido_en: string };

/** Cifras clave: lo primero que el entrenador busca. El peso es la celda protagonista. */
export function ResumenAlumno({
  fechaNacimiento,
  fechaInicio,
  conPeso,
  cambioPeso,
  objetivo,
  archivado,
}: {
  fechaNacimiento: string | null;
  fechaInicio: string | null;
  /** Mediciones con peso, la más reciente primero. */
  conPeso: Pesaje[];
  cambioPeso: number | null;
  objetivo: { tipo: string; nombre: string; fecha_meta: string | null } | null;
  archivado: boolean;
}) {
  const pesoActual = conPeso[0]?.peso_kg ?? null;
  const anios = edad(fechaNacimiento);
  return (
    <section aria-label="Resumen" className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <div className="col-span-2 flex flex-col rounded-[var(--radius-tarjeta)] bg-panel p-4 text-white lg:col-span-1">
        <p className="etiqueta text-white/50">Peso actual</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="leading-none">
            <span className="cifra-display text-5xl">{numero(pesoActual)}</span>
            {pesoActual !== null && <span className="ml-1.5 font-mono text-xs text-white/55">kg</span>}
          </p>
          <LineaTendencia
            valores={[...conPeso].reverse().map((m) => m.peso_kg as number)}
            etiqueta={`Tendencia de peso en ${conPeso.length} mediciones`}
            className="text-white"
          />
        </div>
        <p className="mt-2 text-xs text-white/60">
          {cambioPeso !== null
            ? `${cambioPeso > 0 ? "+" : ""}${numero(cambioPeso)} kg desde la primera medición`
            : conPeso.length ? `Medido el ${fechaCorta(conPeso[0].medido_en)}` : "Sin mediciones"}
        </p>
      </div>
      <Cifra etiqueta="Edad" valor={anios !== null ? String(anios) : "—"} unidad={anios !== null ? "años" : undefined}
        detalle={fechaNacimiento ? fechaCorta(fechaNacimiento) : "Sin fecha de nacimiento"} />
      <Cifra etiqueta="Desde" valor={fechaCorta(fechaInicio)} pequena detalle="Entrena contigo" />
      <Cifra etiqueta="Objetivo principal" valor={objetivo?.nombre ?? "Sin definir"} pequena className="col-span-2 lg:col-span-1"
        detalle={
          objetivo
            ? [
                objetivo.nombre !== ETIQUETA_TIPO_OBJETIVO[objetivo.tipo] ? ETIQUETA_TIPO_OBJETIVO[objetivo.tipo] : null,
                objetivo.fecha_meta ? `Meta: ${fechaCorta(objetivo.fecha_meta)}` : null,
              ].filter(Boolean).join(" · ") || undefined
            : archivado ? undefined : "Defínelo en Editar"
        } />
    </section>
  );
}

function Cifra({
  etiqueta,
  valor,
  unidad,
  detalle,
  pequena = false,
  className = "",
}: {
  etiqueta: string;
  valor: string;
  unidad?: string;
  detalle?: string;
  pequena?: boolean;
  className?: string;
}) {
  return (
    <Tarjeta className={`flex flex-col p-4 ${className}`}>
      <p className="etiqueta">{etiqueta}</p>
      <p className="mt-auto pt-5 leading-none">
        <span className={pequena ? "titulo-display text-[1.75rem] leading-[0.95]" : "cifra-display text-5xl"}>{valor}</span>
        {unidad && <span className="ml-1.5 font-mono text-xs text-tenue">{unidad}</span>}
      </p>
      {detalle && <p className="mt-2 text-xs text-tenue">{detalle}</p>}
    </Tarjeta>
  );
}
