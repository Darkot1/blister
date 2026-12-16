"use client";

import { useActionState } from "react";
import { Aviso } from "@/components/ui/aviso";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { Campo } from "@/components/ui/campo";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { guardarNombreEspacio, type EstadoNombreEspacio } from "./acciones";

/** Nombre del espacio en Ajustes. Al registrarse queda «Espacio de <nombre>»; aquí se pone el del gimnasio o la marca. */
export function TarjetaNombreEspacio({ nombre, editable }: { nombre: string; editable: boolean }) {
  const [estado, enviar] = useActionState<EstadoNombreEspacio, FormData>(guardarNombreEspacio, {});

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-espacio">
        <CabeceraTarjeta id="titulo-espacio" titulo="Tu espacio" />
        <div className="space-y-4 p-4">
          <p className="text-sm text-tenue">
            El nombre de tu gimnasio, estudio o marca. Tus alumnos lo ven en su app y en la ficha de ingreso, donde autorizan a ese nombre a
            tratar sus datos.
          </p>
          {editable ? (
            <form action={enviar} className="space-y-3">
              {estado.error && <Aviso>{estado.error}</Aviso>}
              <Campo
                etiqueta="Nombre del espacio"
                nombre="nombre"
                required
                minLength={2}
                maxLength={80}
                autoComplete="organization"
                defaultValue={estado.valores?.nombre ?? nombre}
                errores={estado.errores?.nombre}
                ayuda={estado.ok ? "Guardado." : undefined}
              />
              <BotonEnvio variante="secundario" textoPendiente="Guardando…">
                Guardar nombre
              </BotonEnvio>
            </form>
          ) : (
            <p className="text-sm">
              <span className="font-medium">{nombre}</span>
              <span className="text-tenue"> · Solo el propietario o un administrador puede cambiarlo.</span>
            </p>
          )}
        </div>
      </section>
    </Tarjeta>
  );
}
