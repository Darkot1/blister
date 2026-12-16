"use client";

import { useActionState } from "react";
import { Campo } from "@/components/ui/campo";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { BotonAccion } from "@/components/ui/boton-accion";
import { Aviso } from "@/components/ui/aviso";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { conectarAlumno, empezarMiEntreno, pedirEnlaceAlumno } from "./acciones";

const inicial: EstadoFormulario = {};

/**
 * Correo (y nombre, si viene del enlace del entrenador) para recibir el enlace de ingreso.
 * Sin contraseña: el alumno entra siempre con un enlace a su correo.
 */
export function FormularioCorreoAlumno({ token }: { token?: string }) {
  const [estado, accion] = useActionState(pedirEnlaceAlumno, inicial);

  if (estado.ok) {
    return (
      <Aviso tipo="exito">
        Te mandamos un enlace a <strong>{estado.valores?.correo}</strong>. Ábrelo en este mismo navegador para entrar. Si no llega en unos
        minutos, revisa la carpeta de spam.
      </Aviso>
    );
  }

  return (
    <form action={accion} className="space-y-4" noValidate>
      {token && <input type="hidden" name="token" value={token} />}
      {estado.error && <Aviso>{estado.error}</Aviso>}
      {token && (
        <Campo etiqueta="Tu nombre" nombre="nombres" autoComplete="given-name" required maxLength={80}
          defaultValue={estado.valores?.nombres} errores={estado.errores?.nombres} />
      )}
      <Campo etiqueta="Tu correo" nombre="correo" type="email" autoComplete="email" required
        defaultValue={estado.valores?.correo} errores={estado.errores?.correo} />
      <BotonEnvio className="w-full" textoPendiente="Enviando…">Mandarme el enlace</BotonEnvio>
    </form>
  );
}

/** Conecta la cuenta con la sesión abierta al alumno del enlace. */
export function BotonConectar({ token }: { token: string }) {
  return (
    <BotonAccion accion={() => conectarAlumno(token)} variante="primario" textoPendiente="Conectando…" className="w-full">
      Conectar mi cuenta
    </BotonAccion>
  );
}

/** Empieza (o retoma) el entreno de hoy; si no se puede (sin plan, ya registrado), dice por qué. */
export function BotonEmpezarEntreno({ alumnoId, texto }: { alumnoId: string; texto: string }) {
  return (
    <BotonAccion accion={empezarMiEntreno.bind(null, alumnoId)} variante="primario" textoPendiente="Abriendo…" className="w-full">
      {texto}
    </BotonAccion>
  );
}
