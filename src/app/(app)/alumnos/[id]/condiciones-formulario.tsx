"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo, Selector, claseSelector } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { ETIQUETA_SEVERIDAD, ETIQUETA_TIPO_CONDICION, SEVERIDADES, TIPOS_CONDICION } from "@/lib/condiciones";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";

type Accion = (estado: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

export type OpcionesZona = { regiones: { id: string; nombre: string }[]; articulaciones: { id: string; nombre: string }[] };

/** Valores iniciales del formulario (los nombres de los campos). */
export type ValoresCondicion = Partial<Record<"tipo" | "zona" | "severidad" | "descripcion" | "fecha_inicio" | "notas_entrenador", string>>;

function Formulario({
  accion,
  zonas,
  inicial,
  hoy,
  textoEnviar,
  alTerminar,
  alCancelar,
  pie,
}: {
  accion: Accion;
  zonas: OpcionesZona;
  inicial: ValoresCondicion;
  hoy: string;
  textoEnviar: string;
  alTerminar: () => void;
  alCancelar: () => void;
  pie?: React.ReactNode;
}) {
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await accion(previo, datos);
    if (resultado.ok) alTerminar();
    return resultado;
  }, {});
  const valor = (campo: keyof ValoresCondicion) => estado.valores?.[campo] ?? inicial[campo] ?? "";
  const errorZona = estado.errores?.zona?.[0];

  return (
    <form action={enviar} className="space-y-4" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Selector
          etiqueta="Tipo"
          nombre="tipo"
          required
          defaultValue={valor("tipo") || "lesion"}
          errores={estado.errores?.tipo}
          opciones={TIPOS_CONDICION.map((t) => ({ valor: t, texto: ETIQUETA_TIPO_CONDICION[t] }))}
        />
        <Selector
          etiqueta="Severidad"
          nombre="severidad"
          defaultValue={valor("severidad")}
          errores={estado.errores?.severidad}
          ayuda="Alta se marca en rojo en el mapa y los avisos."
          opciones={[{ valor: "", texto: "Sin valorar" }, ...SEVERIDADES.map((s) => ({ valor: s, texto: ETIQUETA_SEVERIDAD[s] }))]}
        />
      </div>
      <div>
        <label htmlFor="zona" className="mb-1.5 block text-sm font-medium text-grafito">Zona</label>
        <select
          id="zona"
          name="zona"
          defaultValue={valor("zona")}
          aria-invalid={Boolean(errorZona)}
          aria-describedby={errorZona ? "zona-error" : "zona-ayuda"}
          className={claseSelector}
        >
          <option value="">Sin zona concreta</option>
          <optgroup label="Articulación">
            {zonas.articulaciones.map((a) => <option key={a.id} value={`a:${a.id}`}>{a.nombre}</option>)}
          </optgroup>
          <optgroup label="Región">
            {zonas.regiones.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.nombre}</option>)}
          </optgroup>
        </select>
        {errorZona ? (
          <p id="zona-error" className="mt-1.5 text-sm text-peligro">{errorZona}</p>
        ) : (
          <p id="zona-ayuda" className="mt-1.5 text-sm text-tenue">Con zona, el constructor te avisa de los ejercicios que la cargan.</p>
        )}
      </div>
      <AreaTexto
        etiqueta="Qué le pasa"
        nombre="descripcion"
        required
        rows={2}
        maxLength={500}
        placeholder="Tendinitis rotuliana derecha, molesta al bajar escaleras"
        defaultValue={valor("descripcion")}
        errores={estado.errores?.descripcion}
      />
      <Campo
        etiqueta="Desde"
        nombre="fecha_inicio"
        type="date"
        max={hoy}
        className="max-w-48"
        defaultValue={valor("fecha_inicio")}
        errores={estado.errores?.fecha_inicio}
      />
      <AreaTexto
        etiqueta="Notas para entrenar"
        nombre="notas_entrenador"
        rows={2}
        placeholder="Qué evitar, qué sí tolera, indicaciones del fisioterapeuta…"
        defaultValue={valor("notas_entrenador")}
        errores={estado.errores?.notas_entrenador}
      />
      <p className="text-xs text-tenue">Es información para planificar, no un diagnóstico médico.</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {pie ?? <span />}
        <div className="flex gap-2">
          <Boton type="button" variante="secundario" onClick={alCancelar}>Cancelar</Boton>
          <BotonEnvio textoPendiente="Guardando…">{textoEnviar}</BotonEnvio>
        </div>
      </div>
    </form>
  );
}

/** Botón + diálogo para registrar una condición (también para convertir lo que contó en su solicitud). */
export function NuevaCondicion({
  accion,
  zonas,
  hoy,
  inicial = {},
  texto = "Añadir",
  variante = "secundario",
}: {
  accion: Accion;
  zonas: OpcionesZona;
  hoy: string;
  inicial?: ValoresCondicion;
  texto?: string;
  variante?: "secundario" | "fantasma";
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton type="button" variante={variante} className="h-8 px-3" onClick={() => setAbierto(true)}>
        <Plus aria-hidden className="size-4" /> {texto}
      </Boton>
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Nueva condición">
        <Formulario
          accion={accion}
          zonas={zonas}
          inicial={inicial}
          hoy={hoy}
          textoEnviar="Guardar condición"
          alTerminar={() => setAbierto(false)}
          alCancelar={() => setAbierto(false)}
        />
      </Dialogo>
    </>
  );
}

/** Editar una condición; borrarla queda escondido para los registros hechos por error. */
export function EditarCondicion({
  accion,
  borrar,
  zonas,
  hoy,
  inicial,
  nombre,
}: {
  accion: Accion;
  /** Sin función: quien no es propietario/admin no ve «Borrar registro» (solo puede dar de alta). */
  borrar?: () => Promise<{ error?: string }>;
  zonas: OpcionesZona;
  hoy: string;
  inicial: ValoresCondicion;
  /** Para el lector de pantalla: "Editar Lesión · Rodilla". */
  nombre: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Boton type="button" variante="fantasma" className="h-8 px-2.5" onClick={() => setAbierto(true)} aria-label={`Editar ${nombre}`}>
        <Pencil aria-hidden className="size-4" /> <span className="hidden sm:inline">Editar</span>
      </Boton>
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Editar condición">
        {error && <div className="mb-4"><Aviso>{error}</Aviso></div>}
        <Formulario
          accion={accion}
          zonas={zonas}
          inicial={inicial}
          hoy={hoy}
          textoEnviar="Guardar cambios"
          alTerminar={() => setAbierto(false)}
          alCancelar={() => setAbierto(false)}
          pie={
            borrar && <button
              type="button"
              onClick={() => setConfirmando(true)}
              className="text-sm text-tenue underline decoration-linea-fuerte underline-offset-2 transition-colors duration-150 hover:text-peligro"
            >
              Borrar registro
            </button>
          }
        />
      </Dialogo>
      <DialogoConfirmar
        abierto={confirmando}
        titulo="¿Borrar esta condición?"
        textoConfirmar="Borrar"
        pendiente={borrando}
        alCerrar={() => setConfirmando(false)}
        alConfirmar={async () => {
          setBorrando(true);
          if (!borrar) return;
          const resultado = await borrar();
          setBorrando(false);
          setConfirmando(false);
          if (resultado.error) setError(resultado.error);
          else setAbierto(false);
        }}
      >
        <p>Úsalo solo si la registraste por error. Si ya se recuperó, mejor dala de alta: así queda en su historial.</p>
      </DialogoConfirmar>
    </>
  );
}
