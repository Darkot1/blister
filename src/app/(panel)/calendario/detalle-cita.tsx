"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { CalendarCheck2, CalendarClock, CalendarX2, ClipboardPen, RotateCcw } from "lucide-react";
import { Boton, clasesBoton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { Campo, Selector, claseSelector } from "@/components/ui/campo";
import { Aviso } from "@/components/ui/aviso";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { ETIQUETA_TIPO_CITA, hora } from "@/lib/formato";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { DURACIONES_CITA, type EstadoCita } from "@/lib/validaciones/cita-constantes";
import type { PlanActivo } from "@/lib/entrenamiento/planes";
import { cambiarEstadoCita, elegirDiaCita, reprogramarCita, resincronizarCita } from "./acciones";
import { InsigniaCita } from "./estado-cita";
import type { CitaVista } from "./cita";
import { pad } from "./tiempo";

const ACCIONES: Record<string, { estado: EstadoCita; texto: string; variante?: "primario" | "secundario" | "peligro" }[]> = {
  programada: [
    { estado: "confirmada", texto: "Confirmar", variante: "primario" },
    { estado: "completada", texto: "Marcar completada" },
    { estado: "no_asistio", texto: "No asistió" },
    { estado: "cancelada", texto: "Cancelar cita", variante: "peligro" },
  ],
  confirmada: [
    { estado: "completada", texto: "Marcar completada", variante: "primario" },
    { estado: "no_asistio", texto: "No asistió" },
    { estado: "cancelada", texto: "Cancelar cita", variante: "peligro" },
  ],
  completada: [{ estado: "programada", texto: "Deshacer" }],
  no_asistio: [{ estado: "programada", texto: "Deshacer" }],
};

export function DetalleCita({ cita, alTerminar }: { cita: CitaVista; alTerminar: () => void }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const fecha = partesLocales(cita.iniciaEn).fecha;
  const pendienteDeAtender = cita.estado === "programada" || cita.estado === "confirmada";

  const cambiarEstado = (estado: EstadoCita) => {
    setError(null);
    iniciar(async () => {
      const resultado = await cambiarEstadoCita(cita.id, estado);
      setCancelando(false);
      // Si falla, el diálogo sigue abierto con el error: el entrenador no debe creer que se guardó.
      if (resultado.error) setError(resultado.error);
      else alTerminar();
    });
  };

  if (moviendo) return <FormularioReprogramar cita={cita} alCancelar={() => setMoviendo(false)} alGuardar={alTerminar} />;

  return (
    <div className="space-y-5">
      {error && <Aviso>{error}</Aviso>}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-3 rounded-[var(--radius-tarjeta)] bg-hueso/40 p-4 text-sm ring-1 ring-linea">
        <dt className="etiqueta">Cuándo</dt>
        <dd>
          {etiquetaDiaLarga(fecha)}
          <span className="cifra mt-0.5 block text-[0.8125rem] text-grafito">{hora(cita.iniciaEn)} – {hora(cita.terminaEn)}</span>
        </dd>
        <dt className="etiqueta">Tipo</dt>
        <dd>{ETIQUETA_TIPO_CITA[cita.tipo] ?? cita.tipo}</dd>
        {cita.tipo === "entrenamiento" && (
          <>
            <dt className="etiqueta">Rutina</dt>
            <dd>
              {cita.rutina ? (
                <Link href={`/entrenamiento/planes/${cita.rutina.planId}`} className="font-medium underline underline-offset-2 hover:no-underline">
                  Día {cita.rutina.orden} · {cita.rutina.dia}
                  <span className="font-normal text-tenue"> ({cita.rutina.plan})</span>
                </Link>
              ) : cita.plan ? (
                <ElegirDia cita={cita} plan={cita.plan} alError={setError} />
              ) : (
                <span className="text-tenue">
                  Sin plan activo ·{" "}
                  <Link href="/entrenamiento" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
                    Asignar rutina
                  </Link>
                </span>
              )}
            </dd>
          </>
        )}
        <dt className="etiqueta">Estado</dt>
        <dd><InsigniaCita estado={cita.estado} /></dd>
        {cita.google && (
          <>
            <dt className="etiqueta">Google</dt>
            <dd>
              <EstadoGoogle cita={cita} alError={setError} />
            </dd>
          </>
        )}
        {cita.notas && (
          <>
            <dt className="etiqueta">Notas</dt>
            <dd className="whitespace-pre-line">{cita.notas}</dd>
          </>
        )}
      </dl>

      <div className="flex flex-wrap gap-2 border-t border-linea pt-5">
        {cita.sesionId && cita.rutina && cita.estado !== "no_asistio" && (
          <Link href={`/sesiones/${cita.sesionId}`} className={clasesBoton(cita.estado === "completada" ? "secundario" : "primario")}>
            <ClipboardPen aria-hidden className="size-4" /> {cita.estado === "completada" ? "Ver sesión" : "Registrar sesión"}
          </Link>
        )}
        {pendienteDeAtender && (
          <Boton variante="secundario" disabled={pendiente} onClick={() => setMoviendo(true)}>
            <CalendarClock aria-hidden className="size-4" /> Reprogramar
          </Boton>
        )}
        {(ACCIONES[cita.estado] ?? []).map((a) => (
          <Boton
            key={a.estado}
            // Un solo botón principal: si hay sesión que registrar, ese es el principal.
            variante={a.variante === "primario" && cita.sesionId && cita.rutina ? "secundario" : (a.variante ?? "secundario")}
            disabled={pendiente}
            // Cancelar pide confirmación en un diálogo propio; el resto se aplica al tocar.
            onClick={() => (a.estado === "cancelada" ? setCancelando(true) : cambiarEstado(a.estado))}
          >
            {a.texto}
          </Boton>
        ))}
        <Link href={`/alumnos/${cita.alumnoId}`} className="ml-auto self-center text-sm font-medium text-tinta underline underline-offset-2 hover:no-underline">
          Ver alumno
        </Link>
      </div>

      <DialogoConfirmar
        abierto={cancelando}
        titulo="¿Cancelar esta cita?"
        textoConfirmar={<><CalendarX2 aria-hidden className="size-4" /> Cancelar cita</>}
        pendiente={pendiente}
        alConfirmar={() => cambiarEstado("cancelada")}
        alCerrar={() => setCancelando(false)}
      >
        <p>
          <span className="font-medium text-tinta">{cita.alumno}</span> · {etiquetaDiaLarga(fecha)}, {hora(cita.iniciaEn)}.
        </p>
        <p className="mt-2 text-tenue">
          El horario quedará libre
          {cita.sesionId ? " y la sesión preparada para esa cita se marcará como cancelada" : ""}
          {cita.google ? ". Se quitará de Google Calendar y Google le avisará al alumno" : ""}.
        </p>
      </DialogoConfirmar>
    </div>
  );
}

/** Si la cita está en Google Calendar; si falló, el motivo y un botón para reintentar. */
function EstadoGoogle({ cita, alError }: { cita: CitaVista; alError: (e: string | null) => void }) {
  const [pendiente, iniciar] = useTransition();
  if (cita.google === "sincronizada") {
    return (
      <span className="inline-flex items-center gap-1.5">
        <CalendarCheck2 aria-hidden className="size-4 text-exito" /> En tu Google Calendar
      </span>
    );
  }
  if (cita.estado === "cancelada") return <span className="text-tenue">Quitada de Google Calendar</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={cita.google === "error" ? "text-peligro" : "text-tenue"}>
        {cita.google === "error" ? (cita.googleError ?? "No se pudo sincronizar.") : "Aún no está en Google Calendar."}
      </span>
      <Boton
        type="button"
        variante="secundario"
        className="h-9"
        disabled={pendiente}
        onClick={() =>
          iniciar(async () => {
            alError(null);
            const resultado = await resincronizarCita(cita.id);
            if (resultado.error) alError(resultado.error);
          })
        }
      >
        <RotateCcw aria-hidden className="size-3.5" /> {pendiente ? "Sincronizando…" : "Reintentar"}
      </Boton>
    </div>
  );
}

/** Mover la cita a otro día u hora, sin perder su sesión ni su día del plan. */
function FormularioReprogramar({ cita, alCancelar, alGuardar }: { cita: CitaVista; alCancelar: () => void; alGuardar: () => void }) {
  const inicio = partesLocales(cita.iniciaEn);
  const minutos = Math.round((new Date(cita.terminaEn).getTime() - new Date(cita.iniciaEn).getTime()) / 60_000);
  const duracion = (DURACIONES_CITA as readonly number[]).includes(minutos) ? String(minutos) : "60";
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await reprogramarCita(cita.id, previo, datos);
    if (resultado.ok) alGuardar();
    return resultado;
  }, {});
  const v = estado.valores;

  return (
    <form action={enviar} className="space-y-4" noValidate>
      <p className="text-sm text-tenue">
        Ahora: {etiquetaDiaLarga(inicio.fecha)}, <span className="cifra text-grafito">{hora(cita.iniciaEn)}</span>. Elige el nuevo horario.
      </p>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha" nombre="fecha" type="date" required defaultValue={v?.fecha ?? inicio.fecha} errores={estado.errores?.fecha} />
        <Campo
          etiqueta="Hora"
          nombre="hora"
          type="time"
          step={900}
          required
          defaultValue={v?.hora ?? `${pad(Math.floor(inicio.minutos / 60))}:${pad(inicio.minutos % 60)}`}
          errores={estado.errores?.hora}
        />
        <Selector
          etiqueta="Duración"
          nombre="duracion"
          defaultValue={v?.duracion ?? duracion}
          opciones={DURACIONES_CITA.map((m) => ({ valor: String(m), texto: m < 60 || m % 60 ? `${m} min` : `${m / 60} h` }))}
        />
      </div>
      <div className="flex gap-3 pt-1">
        <BotonEnvio textoPendiente="Guardando…">Mover cita</BotonEnvio>
        <Boton type="button" variante="fantasma" onClick={alCancelar}>
          Volver
        </Boton>
      </div>
    </form>
  );
}

/** Para una cita de entrenamiento sin día del plan: elegirlo ahí mismo. */
function ElegirDia({ cita, plan, alError }: { cita: CitaVista; plan: PlanActivo; alError: (e: string | null) => void }) {
  const sugerido = cita.diaSugeridoId ?? plan.siguienteDiaId;
  const [dia, setDia] = useState(sugerido ?? plan.dias[0]?.id ?? "");
  const [pendiente, iniciar] = useTransition();
  if (!plan.dias.length) return <span className="text-tenue">{plan.nombre} no tiene días.</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`dia-${cita.id}`} className="sr-only">
        Día del plan
      </label>
      <select
        id={`dia-${cita.id}`}
        value={dia}
        onChange={(e) => setDia(e.target.value)}
        className={`${claseSelector} min-w-0 flex-1`}
      >
        {plan.dias.map((d) => (
          <option key={d.id} value={d.id}>
            Día {d.orden} · {d.nombre}
            {d.id === sugerido ? " (le toca)" : ""}
          </option>
        ))}
      </select>
      <Boton
        type="button"
        variante="secundario"
        disabled={pendiente || !dia}
        onClick={() =>
          iniciar(async () => {
            alError(null);
            const resultado = await elegirDiaCita(cita.id, dia);
            if (resultado.error) alError(resultado.error);
          })
        }
      >
        {pendiente ? "Guardando…" : "Asignar día"}
      </Boton>
    </div>
  );
}
