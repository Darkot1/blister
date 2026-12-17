"use client";

import { useState, useTransition } from "react";
import { History, Trash2 } from "lucide-react";
import { type JuntaGuardada, type ResumenJunta } from "@/lib/agentes/juntas";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { claseControl } from "@/components/ui/campo";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { Paginacion, conParametros } from "@/components/ui/paginacion";
import { borrarJunta, leerJunta } from "./acciones";
import { fechaCorta } from "@/lib/formato";
import { type AlumnoJunta, type PaginaHistorial } from "./estado-oficina";
import { AccionesJunta, DecisionLider, PropuestaRutina } from "./propuesta";
import { Evento } from "./junta";

/** Las juntas anteriores: para releer el resultado completo y aplicar sus propuestas cuando quieras. */
export function HistorialJuntas({ juntas, alumnos, paginacion }: { juntas: ResumenJunta[]; alumnos: AlumnoJunta[]; paginacion: PaginaHistorial }) {
  const [filtro, setFiltro] = useState("");
  // La lista solo trae el resumen; el caso completo se pide al abrirla.
  const [elegida, setElegida] = useState<ResumenJunta | null>(null);
  const [abierta, setAbierta] = useState<JuntaGuardada | null>(null);
  const [errorAbrir, setErrorAbrir] = useState<string | null>(null);
  const [abriendo, iniciarAbrir] = useTransition();
  const abrir = (j: ResumenJunta) => {
    setElegida(j);
    setAbierta(null);
    setErrorAbrir(null);
    iniciarAbrir(async () => {
      try {
        const r = await leerJunta(j.id);
        if ("error" in r) setErrorAbrir(r.error);
        else setAbierta(r.junta);
      } catch {
        setErrorAbrir("No se pudo abrir la junta: revisa tu conexión.");
      }
    });
  };
  const cerrar = () => {
    setElegida(null);
    setAbierta(null);
  };
  const [borrando, setBorrando] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const visibles = juntas.filter((j) => !filtro.trim() || normalizar(`${j.alumno} ${j.contexto} ${j.titulo}`).includes(normalizar(filtro.trim())));
  const nombreDe = (j: { alumnoId: string | null }, porDefecto: string) => alumnos.find((a) => a.id === j.alumnoId)?.nombre ?? porDefecto;

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="historial-juntas">
        <CabeceraTarjeta
          id="historial-juntas"
          titulo={
            <span className="inline-flex items-center gap-2">
              <History aria-hidden className="size-4 text-tenue" /> Juntas anteriores
            </span>
          }
          accion={<span className="cifra text-xs text-tenue">{paginacion.total}</span>}
        />
        {juntas.length ? (
          <>
            <div className="border-b border-linea p-3">
              <label>
                <span className="sr-only">Filtrar esta página por alumno o tema</span>
                <input name="filtro_juntas" value={filtro} onChange={(e) => setFiltro(e.target.value)} type="search" placeholder="Filtrar por alumno o tema" className={claseControl} />
              </label>
            </div>
            <ul className="max-h-96 divide-y divide-linea overflow-y-auto">
              {visibles.map((j) => (
                <li key={j.id}>
                  <button type="button" onClick={() => abrir(j)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-4 py-3 text-left transition-colors hover:bg-hueso/40">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{j.titulo}</span>
                      <span className="block truncate text-xs text-tenue">
                        {nombreDe(j, j.alumno)} · {j.contexto}
                      </span>
                    </span>
                    <span className="cifra shrink-0 text-xs text-tenue">{fechaCorta(j.creadoEn)}</span>
                  </button>
                </li>
              ))}
              {!visibles.length && <li className="px-4 py-4 text-sm text-tenue">Ninguna junta coincide.</li>}
            </ul>
            {paginacion.total > paginacion.porPagina && (
              <Paginacion {...paginacion} href={(n) => conParametros("/oficina", { pagina: n })} />
            )}
          </>
        ) : (
          <p className="p-4 text-sm text-tenue">Cuando convoques una junta, su resultado quedará aquí para volver a leerlo y aplicarlo después.</p>
        )}
      </section>

      <Dialogo abierto={elegida !== null} alCerrar={cerrar} titulo={elegida ? `Junta · ${nombreDe(elegida, elegida.alumno)}` : "Junta"} amplio>
        {abriendo && <p className="text-sm text-tenue" role="status">Abriendo la junta…</p>}
        {errorAbrir && (
          <p role="alert" className="text-sm text-peligro">
            {errorAbrir}
          </p>
        )}
        {abierta && !abriendo && (
          <div>
            <p className="cifra text-xs text-tenue">{fechaCorta(abierta.creadoEn)}</p>
            <p className="mt-0.5 text-grafito">{abierta.caso.contexto}</p>
            <DecisionLider caso={abierta.caso} modelos={abierta.modelos} />
            {abierta.caso.rutina && <PropuestaRutina rutina={abierta.caso.rutina} alumno={nombreDe(abierta, abierta.caso.alumno)} />}
            <AccionesJunta caso={abierta.caso} alumnoId={abierta.alumnoId} juntaId={abierta.id} fecha={fechaCorta(abierta.creadoEn)} />
            <h3 className="etiqueta mt-5">Lo que respondió cada agente</h3>
            <ul className="mt-2 space-y-3 border-l border-linea pl-4">
              {abierta.caso.encargos.map((e, i) => (
                <li key={i}>
                  <Evento paso={{ tipo: "informa", encargo: e }} alumno={abierta.caso.alumno} />
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-linea pt-4">
              <Boton variante="peligro" onClick={() => setBorrando(true)}>
                <Trash2 aria-hidden className="size-4" /> Borrar del historial
              </Boton>
            </div>
          </div>
        )}
      </Dialogo>
      <DialogoConfirmar
        abierto={borrando}
        titulo="¿Borrar esta junta?"
        textoConfirmar={<><Trash2 aria-hidden className="size-4" /> Borrar</>}
        pendiente={pendiente}
        alCerrar={() => setBorrando(false)}
        alConfirmar={() =>
          iniciar(async () => {
            if (abierta) await borrarJunta(abierta.id);
            setBorrando(false);
            cerrar();
          })
        }
      >
        <p>Se quita del historial. Las notas o rutinas que creaste a partir de ella se quedan.</p>
      </DialogoConfirmar>
    </Tarjeta>
  );
}
