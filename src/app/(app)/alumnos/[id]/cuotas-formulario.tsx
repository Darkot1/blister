"use client";

import { useActionState, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo, Selector } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";
import { ETIQUETA_METODO, METODOS_PAGO, MONEDAS } from "@/lib/cuotas";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";

type Accion = (
  estado: EstadoFormulario,
  formData: FormData,
) => Promise<EstadoFormulario>;

/** El estado del formulario, que al guardar bien cierra el diálogo. */
function useFormulario(accion: Accion, alTerminar: () => void) {
  return useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = await accion(previo, datos);
    if (resultado.ok) alTerminar();
    return resultado;
  }, {});
}

/** Botón + diálogo para anotar una cuota. Propone la moneda y el monto de la última. */
export function NuevaCuota({
  accion,
  hoy,
  moneda = "COP",
  monto,
  texto = "Añadir",
}: {
  accion: Accion;
  hoy: string;
  moneda?: string;
  monto?: number;
  texto?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton
        type="button"
        variante="secundario"
        className="h-8 px-3"
        onClick={() => setAbierto(true)}
      >
        <Plus aria-hidden className="size-4" /> {texto}
      </Boton>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="Nueva cuota"
      >
        {abierto && (
          <FormularioCuota
            accion={accion}
            hoy={hoy}
            moneda={moneda}
            monto={monto}
            alTerminar={() => setAbierto(false)}
          />
        )}
      </Dialogo>
    </>
  );
}

function FormularioCuota({
  accion,
  hoy,
  moneda,
  monto,
  alTerminar,
}: {
  accion: Accion;
  hoy: string;
  moneda: string;
  monto?: number;
  alTerminar: () => void;
}) {
  const [estado, enviar] = useFormulario(accion, alTerminar);
  const valor = (campo: string, inicial = "") =>
    estado.valores?.[campo] ?? inicial;
  return (
    <form action={enviar} className="space-y-4" noValidate>
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <Campo
        etiqueta="Concepto"
        nombre="concepto"
        required
        maxLength={80}
        placeholder="Mensualidad de enero"
        defaultValue={valor("concepto", "Mensualidad")}
        errores={estado.errores?.concepto}
      />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <Campo
          etiqueta="Monto"
          nombre="monto"
          required
          inputMode="decimal"
          placeholder="120.000"
          defaultValue={valor("monto", monto ? String(monto) : "")}
          errores={estado.errores?.monto}
        />
        <Selector
          etiqueta="Moneda"
          nombre="moneda"
          defaultValue={valor("moneda", moneda)}
          errores={estado.errores?.moneda}
          opciones={MONEDAS.map((m) => ({ valor: m, texto: m }))}
        />
      </div>
      <Campo
        etiqueta="Vence el"
        nombre="vence_el"
        type="date"
        required
        className="max-w-48"
        defaultValue={valor("vence_el", hoy)}
        errores={estado.errores?.vence_el}
        ayuda="Si tienes Telegram vinculado, te aviso 3 días antes y el día que vence."
      />
      <AreaTexto
        etiqueta="Notas"
        nombre="notas"
        rows={2}
        maxLength={300}
        defaultValue={valor("notas")}
        errores={estado.errores?.notas}
      />
      <div className="flex justify-end gap-2">
        <Boton type="button" variante="secundario" onClick={alTerminar}>
          Cancelar
        </Boton>
        <BotonEnvio textoPendiente="Guardando…">Guardar cuota</BotonEnvio>
      </div>
    </form>
  );
}

/** Botón + diálogo para marcar una cuota como pagada; por defecto deja creada la del mes siguiente. */
export function RegistrarPago({
  accion,
  resumen,
}: {
  accion: Accion;
  resumen: string;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton
        type="button"
        variante="secundario"
        className="h-8 px-3"
        onClick={() => setAbierto(true)}
      >
        <Check aria-hidden className="size-4" /> Pagó
      </Boton>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="Registrar pago"
      >
        {abierto && (
          <FormularioPago
            accion={accion}
            resumen={resumen}
            alTerminar={() => setAbierto(false)}
          />
        )}
      </Dialogo>
    </>
  );
}

function FormularioPago({
  accion,
  resumen,
  alTerminar,
}: {
  accion: Accion;
  resumen: string;
  alTerminar: () => void;
}) {
  const [estado, enviar] = useFormulario(accion, alTerminar);
  return (
    <form action={enviar} className="space-y-4">
      {estado.error && <Aviso>{estado.error}</Aviso>}
      <p className="text-sm text-grafito">{resumen}</p>
      <Selector
        etiqueta="Cómo te pagó"
        nombre="metodo"
        className="max-w-60"
        defaultValue=""
        opciones={[
          { valor: "", texto: "Sin indicar" },
          ...METODOS_PAGO.map((m) => ({ valor: m, texto: ETIQUETA_METODO[m] })),
        ]}
      />
      <label className="flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          name="siguiente"
          value="si"
          defaultChecked
          className="mt-0.5 size-4 accent-[var(--acento)]"
        />
        <span>
          Crear la cuota del mes siguiente
          <span className="block text-tenue">
            Mismo concepto y monto, un mes después.
          </span>
        </span>
      </label>
      <div className="flex justify-end gap-2">
        <Boton type="button" variante="secundario" onClick={alTerminar}>
          Cancelar
        </Boton>
        <BotonEnvio textoPendiente="Guardando…">Registrar pago</BotonEnvio>
      </div>
    </form>
  );
}
