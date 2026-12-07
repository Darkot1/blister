import { CalendarCheck, CircleCheck, Clock, UserX, type LucideIcon } from "lucide-react";
import { ETIQUETA_ESTADO_CITA } from "@/lib/formato";

/** Estados que se dibujan en la agenda (canceladas y reprogramadas no ocupan horario). */
export const ESTADOS_VISIBLES = ["programada", "confirmada", "completada", "no_asistio"] as const;

/*
  Cómo se lee la semana, como en una planilla:
  - programada: placa hueso con filo de tinta tenue (por confirmar).
  - confirmada: placa tiza sólida, lo que más pesa en la semana. Sin naranja: el naranja es solo "ahora".
  - completada: tinte de éxito con su filo.
  - no_asistio: rayado de piso, tachada, filo carmesí.
  La marca de la leyenda repite el código: hueca = por confirmar, llena = confirmada.
*/
const ESTILOS: Record<string, { bloque: string; marca: string; barra: string; icono: LucideIcon }> = {
  programada: {
    bloque: "bg-hueso text-tinta shadow-[inset_3px_0_0_var(--linea-fuerte)]",
    marca: "ring-1 ring-inset ring-tinta/70",
    barra: "bg-linea-fuerte",
    icono: Clock,
  },
  confirmada: { bloque: "bg-tinta text-sobre-tinta", marca: "bg-tinta", barra: "bg-tinta", icono: CalendarCheck },
  completada: { bloque: "bg-exito/12 text-tinta shadow-[inset_3px_0_0_var(--exito)]", marca: "bg-exito", barra: "bg-exito", icono: CircleCheck },
  no_asistio: {
    bloque: "trama bg-superficie text-tenue line-through shadow-[inset_3px_0_0_var(--peligro)]",
    marca: "bg-peligro",
    barra: "bg-peligro",
    icono: UserX,
  },
};

const estilo = (estado: string) => ESTILOS[estado] ?? ESTILOS.programada;

/** Marca cuadrada del estado (la misma de la leyenda), para marcas pequeñas. */
export const puntoEstadoCita = (estado: string) => estilo(estado).marca;

/** Barra fina del estado (filo de las filas en la agenda del móvil). */
export const barraEstadoCita = (estado: string) => estilo(estado).barra;

/** Clases de fondo y texto del bloque de una cita en la agenda. */
export const tonoEstadoCita = (estado: string) => estilo(estado).bloque;

export function IconoEstadoCita({ estado, className = "size-3.5" }: { estado: string; className?: string }) {
  const Icono = estilo(estado).icono;
  return <Icono aria-hidden className={className} />;
}

/** Estado de la cita: marca cuadrada + texto (nunca solo color). */
export function InsigniaCita({ estado }: { estado: string }) {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium">
      <span aria-hidden className={`size-1.5 rounded-[1px] ${estilo(estado).marca}`} />
      {ETIQUETA_ESTADO_CITA[estado] ?? estado}
    </span>
  );
}
