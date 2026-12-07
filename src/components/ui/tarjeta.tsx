import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

/**
 * Hoja de planilla: superficie un paso sobre el lienzo, filo de 1 px y esquinas de 8 px. Sin sombra.
 * `discontinua`: zona de riesgo (archivar, eliminar): sin fondo y con borde discontinuo real (el filo
 * normal es un `ring`, así que un `border-dashed` suelto no se pintaría).
 */
export function Tarjeta({ className = "", discontinua = false, children, ...props }: React.ComponentProps<"div"> & { discontinua?: boolean }) {
  const piel = discontinua ? "border border-dashed border-linea-fuerte/60" : "bg-superficie ring-1 ring-linea";
  return (
    <div className={`rounded-[var(--radius-tarjeta)] ${piel} ${className}`} {...props}>
      {children}
    </div>
  );
}

/** Cabecera de tarjeta: rótulo de planilla (mono en versalitas) a la izquierda, acción a la derecha, regla debajo. */
export function CabeceraTarjeta({
  id,
  titulo,
  accion,
  className = "",
}: {
  id?: string;
  titulo: React.ReactNode;
  accion?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-h-12 items-center justify-between gap-3 border-b border-linea px-5 ${className}`}>
      <h2 id={id} className="font-mono text-xs font-semibold tracking-[0.06em] text-grafito uppercase">{titulo}</h2>
      {accion}
    </div>
  );
}

/** Enlace pequeño "Ver todo ↗" para la cabecera de una tarjeta. */
export function EnlaceTarjeta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group/enlace inline-flex items-center gap-0.5 rounded-[var(--radius-chip)] text-sm font-medium text-tenue underline-offset-4 transition-colors duration-150 hover:text-tinta hover:underline">
      {children}
      <ArrowUpRight aria-hidden className="size-3.5 transition-transform duration-150 ease-salida group-hover/enlace:translate-x-px group-hover/enlace:-translate-y-px" />
    </Link>
  );
}

/** Lista con separadores dentro de una tarjeta. */
export function Lista({
  className = "",
  ordenada = false,
  children,
}: {
  className?: string;
  ordenada?: boolean;
  children: React.ReactNode;
}) {
  const Etiqueta = ordenada ? "ol" : "ul";
  return <Etiqueta className={`divide-y divide-linea ${className}`}>{children}</Etiqueta>;
}

/** Estado vacío: siempre explicado y, si aplica, con la siguiente acción. */
export function Vacio({
  icono,
  titulo,
  texto,
  accion,
  className = "",
}: {
  icono?: React.ReactNode;
  titulo: string;
  texto: string;
  accion?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`trama flex flex-col items-center rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-6 py-14 text-center ${className}`}>
      {icono && <div className="mb-4 grid size-11 place-items-center rounded-[var(--radius-control)] bg-superficie text-grafito ring-1 ring-linea">{icono}</div>}
      <p className="titulo-display text-2xl leading-none">{titulo}</p>
      <p className="mt-1.5 max-w-sm text-sm text-tenue">{texto}</p>
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

/** Control segmentado: opciones excluyentes dentro de una caja hueso; la activa, placa tiza. */
export const claseSegmentado = "inline-flex rounded-[var(--radius-control)] bg-hueso p-0.5 [scrollbar-width:none]";
export const claseSegmento = (activo: boolean) =>
  `h-8 rounded-[calc(var(--radius-control)-2px)] px-3 text-sm transition-[color,background-color,transform] duration-150 ease-salida active:scale-[0.97] ${activo ? "bg-tinta font-semibold text-sobre-tinta" : "text-grafito hover:text-tinta"}`;
