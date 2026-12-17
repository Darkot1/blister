"use client";

import { useActionState, useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { BotonEnvio } from "@/components/ui/boton-envio";
import { AreaTexto, Campo, Selector } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";
import { actualizarMusculo, crearMusculo, eliminarMusculo } from "../acciones";

type Musculo = { id: string; nombre: string; descripcion: string | null; propio: boolean; ejercicios: number };
type Grupo = { id: string; nombre: string; musculos: Musculo[] };
type Edicion = { modo: "nuevo"; grupoId?: string } | { modo: "editar"; musculo: Musculo; grupoId: string };

export function GestorMusculos({ grupos }: { grupos: Grupo[] }) {
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const propios = grupos.reduce((n, g) => n + g.musculos.filter((m) => m.propio).length, 0);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-tenue">
          {propios ? <span className="font-medium text-grafito"><span className="cifra">{propios}</span> {propios === 1 ? "músculo propio" : "músculos propios"}. </span> : ""}
          Los que no tienen dibujo en el mapa aparecen en la lista de “músculos profundos”.
        </p>
        <Boton onClick={() => setEdicion({ modo: "nuevo" })}>
          <Plus aria-hidden className="size-4" /> Nuevo músculo
        </Boton>
      </div>

      {/* Columnas en lugar de rejilla: los grupos tienen alturas muy distintas y así no quedan huecos. */}
      <div className="gap-4 md:columns-2 xl:columns-3">
        {grupos.map((g) => (
          <Tarjeta key={g.id} className="mb-4 break-inside-avoid overflow-hidden">
            <section aria-labelledby={`grupo-${g.id}`}>
              <CabeceraTarjeta
                id={`grupo-${g.id}`}
                titulo={g.nombre}
                accion={
                  <span className="-mr-2 flex items-center gap-1">
                  <span className="cifra text-xs text-tenue">{g.musculos.length}</span>
                  <button
                    type="button"
                    onClick={() => setEdicion({ modo: "nuevo", grupoId: g.id })}
                    aria-label={`Nuevo músculo en ${g.nombre}`}
                    className="tactil grid size-8 place-items-center rounded-[var(--radius-control)] text-tenue transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.94]"
                  >
                    <Plus aria-hidden className="size-4" />
                  </button>
                  </span>
                }
              />
              {g.musculos.length ? (
                <ul className="divide-y divide-linea">
                  {g.musculos.map((m) => (
                    <li key={m.id} className="flex min-h-11 items-center gap-2 px-4 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{m.nombre}</span>
                        <span className="cifra block text-[0.6875rem] text-tenue">
                          {m.ejercicios ? `${m.ejercicios} ${m.ejercicios === 1 ? "ejercicio" : "ejercicios"}` : "Sin ejercicios"}
                        </span>
                      </span>
                      {m.propio ? (
                        <>
                          <span className="inline-flex h-6 items-center gap-1.5 rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium text-tinta">
                            <span aria-hidden className="size-1.5 bg-tinta" />
                            Propio
                          </span>
                          <button
                            type="button"
                            onClick={() => setEdicion({ modo: "editar", musculo: m, grupoId: g.id })}
                            aria-label={`Editar ${m.nombre}`}
                            className="tactil grid size-8 place-items-center rounded-[var(--radius-control)] text-tenue transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.94]"
                          >
                            <Pencil aria-hidden className="size-4" />
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-linea px-2 text-xs text-tenue">Global</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="trama m-3 rounded-[var(--radius-control)] px-4 py-4 text-sm text-tenue">Sin músculos.</p>
              )}
            </section>
          </Tarjeta>
        ))}
      </div>

      <Dialogo
        abierto={edicion !== null}
        alCerrar={() => setEdicion(null)}
        titulo={edicion?.modo === "editar" ? "Editar músculo" : "Nuevo músculo"}
      >
        {edicion && (
          <FormularioMusculo
            key={edicion.modo === "editar" ? edicion.musculo.id : `nuevo-${edicion.grupoId ?? ""}`}
            edicion={edicion}
            grupos={grupos}
            alTerminar={() => setEdicion(null)}
          />
        )}
      </Dialogo>
    </>
  );
}

function FormularioMusculo({ edicion, grupos, alTerminar }: { edicion: Edicion; grupos: Grupo[]; alTerminar: () => void }) {
  const musculo = edicion.modo === "editar" ? edicion.musculo : null;
  const [estado, enviar] = useActionState(async (previo: EstadoFormulario, datos: FormData) => {
    const resultado = musculo ? await actualizarMusculo(musculo.id, previo, datos) : await crearMusculo(previo, datos);
    if (resultado.ok) alTerminar();
    return resultado;
  }, {});
  const [eliminando, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const v = estado.valores;

  return (
    <form action={enviar} className="space-y-4" noValidate>
      {(estado.error || errorEliminar) && <Aviso>{estado.error ?? errorEliminar}</Aviso>}
      <Campo etiqueta="Nombre" nombre="nombre" required autoComplete="off" placeholder="Ej.: Tibial posterior"
        defaultValue={v?.nombre ?? musculo?.nombre} errores={estado.errores?.nombre} />
      <Selector
        etiqueta="Grupo muscular"
        nombre="grupo_muscular_id"
        defaultValue={v?.grupo_muscular_id ?? edicion.grupoId ?? ""}
        errores={estado.errores?.grupo_muscular_id}
        opciones={[{ valor: "", texto: "Elige el grupo" }, ...grupos.map((g) => ({ valor: g.id, texto: g.nombre }))]}
      />
      <AreaTexto etiqueta="Descripción" nombre="descripcion" rows={2} placeholder="Opcional: ubicación, función…"
        defaultValue={v?.descripcion ?? musculo?.descripcion ?? ""} errores={estado.errores?.descripcion} />
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <BotonEnvio textoPendiente="Guardando…">{musculo ? "Guardar cambios" : "Crear músculo"}</BotonEnvio>
        <Boton type="button" variante="fantasma" onClick={alTerminar}>Cancelar</Boton>
        {musculo && (
          <Boton
            type="button"
            variante="peligro"
            className="ml-auto"
            disabled={eliminando || musculo.ejercicios > 0}
            title={musculo.ejercicios > 0 ? "Está en uso: quítalo antes de los ejercicios que lo usan" : undefined}
            onClick={() => setConfirmando(true)}
          >
            <Trash2 aria-hidden className="size-4" /> Eliminar
          </Boton>
        )}
        {musculo && (
          <DialogoConfirmar
            abierto={confirmando}
            titulo={`¿Eliminar «${musculo.nombre}»?`}
            textoConfirmar={<><Trash2 aria-hidden className="size-4" /> Eliminar músculo</>}
            pendiente={eliminando}
            alCerrar={() => setConfirmando(false)}
            alConfirmar={() =>
              iniciar(async () => {
                const r = await eliminarMusculo(musculo.id);
                setConfirmando(false);
                if (r.error) setErrorEliminar(r.error);
                else alTerminar();
              })
            }
          >
            <p>Se borrará de tu catálogo. No se puede deshacer.</p>
          </DialogoConfirmar>
        )}
      </div>
      {musculo && musculo.ejercicios > 0 && (
        <p className="text-sm text-tenue">
          Está en uso en {musculo.ejercicios} {musculo.ejercicios === 1 ? "ejercicio" : "ejercicios"}: para eliminarlo, quítalo primero de ellos.
        </p>
      )}
    </form>
  );
}
