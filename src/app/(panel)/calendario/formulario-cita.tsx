"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CalendarCheck2, CalendarX2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo, Selector } from "@/components/ui/campo";
import { Aviso } from "@/components/ui/aviso";
import { BuscadorOpciones } from "@/components/ui/buscador-opciones";
import { ETIQUETA_TIPO_CITA } from "@/lib/formato";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { DURACIONES_CITA } from "@/lib/validaciones/cita-constantes";
import { crearCita } from "./acciones";
import type { AlumnoAgenda, Borrador } from "./cita";

export function FormularioCita({
  borrador,
  alumnos,
  googleConectado,
  alGuardar,
}: {
  borrador: Borrador;
  alumnos: AlumnoAgenda[];
  googleConectado: boolean;
  alGuardar: () => void;
}) {
  const [alumnoId, setAlumnoId] = useState(borrador.alumnoId ?? "");
  const [tipo, setTipo] = useState("entrenamiento");
  const alumno = alumnos.find((a) => a.id === alumnoId);
  const plan = alumno?.plan ?? null;
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await crearCita(previo, datos);
    if (resultado.ok) alGuardar();
    return resultado;
  }, {});
  const v = estado.valores;

  if (!alumnos.length) {
    return (
      <p className="text-tenue">
        Necesitas al menos un alumno activo para agendar.{" "}
        <Link href="/alumnos/nuevo" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">Registrar alumno</Link>
      </p>
    );
  }

  return (
    <form action={enviar} className="space-y-4" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <BuscadorOpciones
        etiqueta="Alumno"
        nombre="alumno_id"
        required
        valor={alumnoId}
        alCambiar={setAlumnoId}
        marcador="Busca por nombre"
        vacio="Ningún alumno activo con ese nombre."
        errores={estado.errores?.alumno_id}
        opciones={alumnos.map((a) => ({ valor: a.id, texto: a.nombre, detalle: a.plan ? `Rutina: ${a.plan.nombre}` : undefined }))}
      />
      {alumno && <AvisoGoogle alumno={alumno} conectado={googleConectado} />}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha" nombre="fecha" type="date" required
          defaultValue={v?.fecha ?? borrador.fecha} errores={estado.errores?.fecha} />
        <Campo etiqueta="Hora" nombre="hora" type="time" step={900} required
          defaultValue={v?.hora ?? borrador.hora ?? "07:00"} errores={estado.errores?.hora} />
        <Selector etiqueta="Duración" nombre="duracion" defaultValue={v?.duracion ?? "60"}
          opciones={DURACIONES_CITA.map((m) => ({ valor: String(m), texto: m < 60 || m % 60 ? `${m} min` : `${m / 60} h` }))} />
        <Selector etiqueta="Tipo" nombre="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}
          opciones={Object.entries(ETIQUETA_TIPO_CITA).map(([valor, texto]) => ({ valor, texto }))} />
      </div>
      {tipo === "entrenamiento" && alumnoId && (
        plan && plan.dias.length ? (
          <Selector
            key={plan.id}
            etiqueta={`Qué entrena · ${plan.nombre}`}
            nombre="plan_dia_id"
            defaultValue={v?.plan_dia_id ?? plan.siguienteDiaId ?? ""}
            ayuda="Te proponemos el día que sigue en su plan."
            opciones={[
              ...plan.dias.map((d) => ({
                valor: d.id,
                texto: `Día ${d.orden} · ${d.nombre}${d.id === plan.siguienteDiaId ? " (le toca)" : ""}`,
              })),
              { valor: "", texto: "Sin rutina, solo la cita" },
            ]}
          />
        ) : (
          <p className="trama rounded-[var(--radius-tarjeta)] border border-dashed border-linea-fuerte/60 px-3 py-2.5 text-sm text-tenue">
            Este alumno no tiene un plan activo.{" "}
            <Link href="/entrenamiento" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
              Asígnale una rutina
            </Link>{" "}
            para saber qué entrena en cada cita.
          </p>
        )
      )}
      <AreaTexto etiqueta="Notas" nombre="notas" rows={2} placeholder="Opcional: lugar, enfoque de la sesión…"
        defaultValue={v?.notas} />
      <div className="flex gap-3 pt-1">
        <BotonEnvio textoPendiente="Guardando…">Agendar</BotonEnvio>
        <Boton type="button" variante="fantasma" onClick={alGuardar}>Cancelar</Boton>
      </div>
    </form>
  );
}

/** Qué pasará en Google Calendar al agendar, en una línea bajo el alumno. */
function AvisoGoogle({ alumno, conectado }: { alumno: AlumnoAgenda; conectado: boolean }) {
  const nombre = alumno.nombre.split(" ")[0];
  if (!conectado) {
    return (
      <p className="-mt-2 flex items-start gap-2 text-xs text-tenue">
        <CalendarX2 aria-hidden className="mt-px size-3.5 shrink-0" />
        <span>
          Para recibir recordatorios,{" "}
          <Link href="/configuracion?seccion=conexiones" className="font-medium text-grafito underline underline-offset-2">
            conecta Google Calendar
          </Link>
          .
        </span>
      </p>
    );
  }
  return (
    <p className={`-mt-2 flex items-start gap-2 text-xs ${alumno.tieneCorreo ? "text-tenue" : "text-aviso"}`}>
      <CalendarCheck2 aria-hidden className="mt-px size-3.5 shrink-0" />
      {alumno.tieneCorreo ? (
        `Se añadirá a tu Google Calendar y ${nombre} recibirá la invitación con sus recordatorios.`
      ) : (
        <span>
          Se añadirá a tu Google Calendar. {nombre} no tiene correo: no le llegará invitación.{" "}
          <Link href={`/alumnos/${alumno.id}/editar`} className="font-medium underline underline-offset-2">
            Agregar correo
          </Link>
        </span>
      )}
    </p>
  );
}
