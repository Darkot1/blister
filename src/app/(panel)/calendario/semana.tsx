"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { partesLocales } from "@/lib/calendario";
import { ESTADOS_VISIBLES, InsigniaCita } from "./estado-cita";
import type { AlumnoAgenda, Borrador, CitaVista } from "./cita";
import { RejillaSemana } from "./rejilla";
import { AgendaMovil } from "./agenda-movil";
import { FormularioCita } from "./formulario-cita";
import { DetalleCita } from "./detalle-cita";

export function CalendarioSemana({
  dias,
  hoy,
  citas,
  alumnos,
  alumnoInicial,
  abrirNueva = false,
  barra,
  resumen,
  googleConectado = false,
}: {
  googleConectado?: boolean;
  barra?: React.ReactNode;
  /** Bloque bajo la barra (rutinas de la semana). */
  resumen?: React.ReactNode;
  dias: string[];
  hoy: string;
  citas: CitaVista[];
  alumnos: AlumnoAgenda[];
  alumnoInicial?: string;
  abrirNueva?: boolean;
}) {
  const fechaPorDefecto = dias.includes(hoy) ? hoy : dias[0];
  // Desde la ficha del alumno (?alumno=…) el formulario abre con el alumno y la fecha de hoy ya puestos.
  const [borrador, setBorrador] = useState<Borrador | null>(
    alumnoInicial ? { alumnoId: alumnoInicial, fecha: fechaPorDefecto } : abrirNueva ? { fecha: fechaPorDefecto } : null,
  );
  const [idSeleccionada, setIdSeleccionada] = useState<string | null>(null);
  const seleccionada = citas.find((c) => c.id === idSeleccionada) ?? null;

  const porDia = new Map(dias.map((d) => [d, [] as CitaVista[]]));
  for (const c of citas) porDia.get(partesLocales(c.iniciaEn).fecha)?.push(c);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {barra}
        <Boton onClick={() => setBorrador({ fecha: fechaPorDefecto })}>
          <Plus aria-hidden className="size-4" /> Nueva cita
        </Boton>
      </div>

      {resumen}

      <RejillaSemana dias={dias} hoy={hoy} porDia={porDia} alElegirHueco={setBorrador} alElegirCita={setIdSeleccionada} />
      <AgendaMovil dias={dias} hoy={hoy} porDia={porDia} alElegirCita={setIdSeleccionada} />

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p id="leyenda-agenda" className="etiqueta">Leyenda</p>
        <ul aria-labelledby="leyenda-agenda" className="flex flex-wrap gap-1.5 text-sm">
          {ESTADOS_VISIBLES.map((estado) => (
            <li key={estado}><InsigniaCita estado={estado} /></li>
          ))}
        </ul>
      </div>

      <Dialogo abierto={borrador !== null} alCerrar={() => setBorrador(null)} titulo="Nueva cita">
        {borrador && (
          <FormularioCita
            key={JSON.stringify(borrador)}
            borrador={borrador}
            alumnos={alumnos}
            googleConectado={googleConectado}
            alGuardar={() => setBorrador(null)}
          />
        )}
      </Dialogo>

      <Dialogo
        abierto={seleccionada !== null}
        alCerrar={() => setIdSeleccionada(null)}
        titulo={seleccionada?.alumno ?? ""}
      >
        {seleccionada && <DetalleCita key={seleccionada.id} cita={seleccionada} alTerminar={() => setIdSeleccionada(null)} />}
      </Dialogo>
    </>
  );
}
