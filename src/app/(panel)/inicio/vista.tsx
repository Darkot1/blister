import { CalendarPlus, ClipboardList } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import { Encabezado } from "@/components/comunes/encabezado";
import { etiquetaDiaLarga } from "@/lib/calendario";
import type { CitaResumen } from "../calendario/fila-cita";
import { AgendaHoy, type CitaHoy } from "./agenda-hoy";
import { AccesosRapidos, CitasSemana, Indicador, NuevosAlumnos, ProximosDias, Solicitudes, type Solicitud } from "./tarjetas";

/** El panel de inicio como planilla del día; solo presenta, los datos llegan de page.tsx. */
export function VistaPanel({
  hoy,
  titulo,
  deHoy,
  ahora,
  siguienteId,
  nombre,
  semana,
  proximas,
  recientes,
  activos,
  inactivos,
  porAtender,
  solicitudes,
  solicitudesNuevas,
  paginaActiva,
}: {
  hoy: string;
  titulo: string;
  deHoy: CitaHoy[];
  /** Minuto actual del día (Bogotá). */
  ahora: number;
  siguienteId?: string;
  nombre: Map<string, string>;
  semana: { fecha: string; etiqueta: string; valor: number }[];
  proximas: CitaResumen[];
  recientes: { id: string; nombres: string; apellidos: string; creado_en: string }[];
  activos: number;
  inactivos: number;
  porAtender: number;
  /** Las solicitudes nuevas más recientes de la página pública (hasta 4) y cuántas hay en total. */
  solicitudes: Solicitud[];
  solicitudesNuevas: number;
  paginaActiva: boolean;
}) {
  return (
    <>
      <Encabezado
        miga={etiquetaDiaLarga(hoy)}
        titulo={titulo}
        acciones={
          <>
            <EnlaceBoton href="/sesiones" variante="secundario">
              <ClipboardList aria-hidden className="size-4" /> Registrar sesión
            </EnlaceBoton>
            <EnlaceBoton href="/calendario?nueva=1">
              <CalendarPlus aria-hidden className="size-4" /> Nueva cita
            </EnlaceBoton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AgendaHoy deHoy={deHoy} ahora={ahora} siguienteId={siguienteId} nombre={nombre} />
        <Indicador
          href="/alumnos"
          etiqueta="Alumnos"
          valor={activos}
          unidad={activos === 1 ? "activo" : "activos"}
          detalle={inactivos ? `${inactivos} en pausa` : "Ninguno en pausa"}
        />
        <Indicador
          href="/calendario"
          etiqueta="Citas"
          valor={porAtender}
          unidad={porAtender === 1 ? "cita" : "citas"}
          detalle="Por atender en los próximos 8 días"
        />
        <CitasSemana semana={semana} hoy={hoy} />
        <ProximosDias proximas={proximas} nombre={nombre} />
        <Solicitudes solicitudes={solicitudes} nuevas={solicitudesNuevas} paginaActiva={paginaActiva} />
        <NuevosAlumnos recientes={recientes} />
        <AccesosRapidos />
      </div>
    </>
  );
}
