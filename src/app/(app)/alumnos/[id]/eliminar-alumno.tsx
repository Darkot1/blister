"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { claseControl } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";

/**
 * Eliminar un alumno archivado para siempre. Como no se deshace (se va su ficha de salud, sus planes,
 * mediciones y fotos), se confirma escribiendo su nombre.
 */
export function EliminarAlumno({ nombre, accion }: { nombre: string; accion: () => Promise<{ error?: string } | void> }) {
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const coincide = escrito.trim().toLocaleLowerCase("es") === nombre.trim().toLocaleLowerCase("es");

  const cerrar = () => {
    if (pendiente) return;
    setAbierto(false);
    setEscrito("");
    setError(null);
  };
  const eliminar = () =>
    iniciar(async () => {
      setError(null);
      const r = await accion();
      if (r?.error) setError(r.error);
    });

  return (
    <>
      <Boton variante="peligro" onClick={() => setAbierto(true)}>
        <Trash2 aria-hidden className="size-4" /> Eliminar
      </Boton>
      <Dialogo abierto={abierto} alCerrar={cerrar} titulo={`¿Eliminar a ${nombre} para siempre?`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (coincide && !pendiente) eliminar();
          }}
          className="space-y-4 text-sm text-grafito"
        >
          <p>
            Se borran su ficha de ingreso (cuestionario de salud y autorizaciones), sus planes, mediciones, notas, lesiones y fotos. No se
            puede deshacer. Si solo quieres sacarlo de tus listas, déjalo archivado.
          </p>
          <div>
            <label htmlFor="confirmar-nombre" className="mb-1.5 block font-medium">
              Escribe «{nombre}» para confirmar
            </label>
            <input
              id="confirmar-nombre"
              value={escrito}
              onChange={(e) => setEscrito(e.target.value)}
              autoComplete="off"
              className={claseControl}
            />
          </div>
          {error && (
            <p role="alert" className="text-peligro">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Boton type="button" variante="secundario" disabled={pendiente} onClick={cerrar} autoFocus>
              Volver
            </Boton>
            <Boton type="submit" variante="peligro" disabled={!coincide || pendiente}>
              {pendiente ? "Eliminando…" : "Eliminar para siempre"}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </>
  );
}
