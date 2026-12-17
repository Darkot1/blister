"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AGENTES, LIDER, agentePorId } from "@/lib/agentes/catalogo";
import { DURACION, guionDe, type CasoJunta, type Junta, type ResumenJunta } from "@/lib/agentes/juntas";
import { Dialogo } from "@/components/ui/dialogo";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { PUESTOS, useOficinaViva } from "./movimiento";
import { Plano } from "./plano";
import { consultarJunta } from "./acciones";
import { hora } from "@/lib/formato";
import { partesLocales } from "@/lib/calendario";
import { type AlumnoJunta, type PaginaHistorial, colocar, guardarPuestos, puestoDe, useMinuto, usePuestos } from "./estado-oficina";
import { Convocar } from "./convocar";
import { PanelJunta } from "./junta";
import { Detalle, Equipo, IconoAgente } from "./equipo";
import { HistorialJuntas } from "./historial";

export function Oficina({ alumnos, historial, paginaHistorial }: { alumnos: AlumnoJunta[]; historial: ResumenJunta[]; paginaHistorial: PaginaHistorial }) {
  const puestos = usePuestos();
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [eligiendoPara, setEligiendoPara] = useState<string | null>(null);
  const [junta, setJunta] = useState<Junta | null>(null);
  const [paso, setPaso] = useState(0);
  // Número de la junta en pantalla: cada una monta su panel desde cero (su modal de resultado se abre al terminar).
  const [numeroJunta, setNumeroJunta] = useState(0);
  // Cada junta lleva un número: una respuesta que llega tarde (de una junta ya cerrada) se descarta.
  const idJunta = useRef(0);
  const minuto = useMinuto();
  const instante = minuto === null ? null : new Date(minuto * 60_000).toISOString();

  // La junta avanza sola, un paso a la vez; mientras los agentes piensan, espera antes de los informes.
  useEffect(() => {
    if (!junta || paso >= junta.guion.length) return;
    const siguiente = junta.guion[paso].tipo;
    if (junta.consulta === "pendiente" && (siguiente === "informa" || siguiente === "decide")) return;
    const espera = setTimeout(() => setPaso((p) => p + 1), DURACION[junta.guion[paso - 1].tipo]);
    return () => clearTimeout(espera);
  }, [junta, paso]);

  const sentados = AGENTES.filter((a) => puestoDe(puestos, a.id)).map((a) => a.id);
  const enPuestos = useMemo(
    () => PUESTOS.flatMap((puesto) => (puestos[puesto.id] ? [{ agente: agentePorId(puestos[puesto.id])!, puesto }] : [])),
    [puestos],
  );
  const agente = seleccionado ? agentePorId(seleccionado) : undefined;
  const puestoElegido = PUESTOS.find((p) => p.id === eligiendoPara);
  const { escena, saludar } = useOficinaViva(enPuestos, junta, paso);

  function abrirPuesto(puesto: string) {
    if (puesto === LIDER.id) return setSeleccionado(LIDER.id);
    if (puestos[puesto]) setSeleccionado(puestos[puesto]);
    else setEligiendoPara(puesto);
  }

  function asignar(agenteId: string) {
    const libre = PUESTOS.find((p) => !puestos[p.id]);
    if (!libre) return;
    guardarPuestos(colocar(puestos, libre.id, agenteId));
    setSeleccionado(agenteId);
  }

  function convocar(pedido: { alumnoId: string | null; situacion: string }) {
    setSeleccionado(null);
    const presentes = new Set(sentados);
    const alumno = alumnos.find((a) => a.id === pedido.alumnoId);
    // Aún sin encargos: el guion es solo "convoca" y "decide" hasta que el líder reparta.
    const caso: CasoJunta = {
      id: "junta",
      titulo: "Junta",
      alumno: alumno?.nombre ?? "Tu caso",
      contexto: pedido.situacion.trim() || "Revisión general.",
      encargos: [],
      decision: { titulo: "", resumen: "" },
    };
    const id = ++idJunta.current;
    setNumeroJunta(id);
    setJunta({ caso, guion: guionDe(caso, presentes), asistentes: sentados, consulta: "pendiente", alumnoId: pedido.alumnoId });
    setPaso(1);
    // Mientras caminan a la sala, el servidor arma el expediente y consulta al líder y a cada agente con IA.
    consultarJunta({ alumnoId: pedido.alumnoId, situacion: pedido.situacion, presentes: sentados })
      .then((r) => {
        if (idJunta.current !== id) return;
        setJunta((j) =>
          j && (r.ok
            ? { ...j, caso: r.caso, guion: guionDe(r.caso, presentes), consulta: "lista", modelos: r.modelos, juntaId: r.juntaId }
            : { ...j, consulta: "fallo", aviso: r.error }),
        );
      })
      .catch(() => {
        if (idJunta.current === id) setJunta((j) => j && { ...j, consulta: "fallo", aviso: "No se pudo consultar a los agentes." });
      });
  }

  return (
    // Columnas en minmax(0,…): con columnas implícitas (auto), un hijo ancho estiraba la rejilla y la página se desplazaba de lado en el celular.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Convocar
      alumnos={alumnos}
      asistentes={sentados.map((id) => agentePorId(id)!)}
      enCurso={Boolean(junta)}
      alConvocar={convocar}
    />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta
          titulo={junta ? "Junta en curso" : "Tu oficina"}
          accion={
            <p className="etiqueta cifra">
              {instante && <span className="text-grafito">{hora(instante)} · </span>}
              {sentados.length} de {PUESTOS.length} puestos ocupados
            </p>
          }
        />
        <div className="oficina-iso px-1 py-3 sm:px-4 sm:py-4">
          <Plano
            minuto={instante ? partesLocales(instante).minutos : null}
            escena={escena}
            puestos={puestos}
            seleccionado={seleccionado}
            enJunta={Boolean(junta)}
            alPuesto={abrirPuesto}
            alAgente={(id) => {
              saludar(id);
              setSeleccionado(id);
            }}
          />
        </div>
        <p className="border-t border-linea px-5 py-3 text-sm text-tenue">
          {junta
            ? "El líder reparte el caso en la sala de juntas; desde ahí cada agente consulta la base de datos y le devuelve su parte."
            : "Toca un escritorio libre para sentar a un agente, o a un agente para saludarlo. Acerca con los botones o pellizcando, y arrastra para moverte."}
        </p>
      </Tarjeta>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-8">
        {junta ? (
          <PanelJunta
            key={numeroJunta}
            junta={junta}
            paso={paso}
            // Saltar no se salta la espera: sin respuestas, se queda justo antes de los informes.
            alSaltar={() =>
              setPaso(
                junta.consulta === "pendiente"
                  ? junta.guion.findIndex((p) => p.tipo === "informa" || p.tipo === "decide")
                  : junta.guion.length,
              )
            }
            alTerminar={() => {
              idJunta.current++;
              setJunta(null);
              setPaso(0);
            }}
          />
        ) : agente ? (
          <Detalle
            agente={agente}
            alumnos={alumnos}
            puesto={puestoDe(puestos, agente.id)?.numero}
            hayLibre={sentados.length < PUESTOS.length}
            alVolver={() => setSeleccionado(null)}
            alColocar={() => asignar(agente.id)}
            alRetirar={() => guardarPuestos(Object.fromEntries(Object.entries(puestos).filter(([, a]) => a !== agente.id)))}
          />
        ) : (
          <Equipo puestos={puestos} alElegir={setSeleccionado} />
        )}
      </div>
    </div>

      <Dialogo abierto={Boolean(puestoElegido)} alCerrar={() => setEligiendoPara(null)} titulo={puestoElegido ? `Puesto ${puestoElegido.numero}` : ""}>
        <p className="text-sm text-tenue">¿Quién se sienta aquí?</p>
        <ul className="mt-4 grid gap-2">
          {AGENTES.map((a) => {
            const actual = puestoDe(puestos, a.id);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!eligiendoPara) return;
                    guardarPuestos(colocar(puestos, eligiendoPara, a.id));
                    setEligiendoPara(null);
                    setSeleccionado(a.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-[var(--radius-tarjeta)] bg-hueso/50 px-3 py-2.5 text-left transition-colors hover:bg-hueso"
                >
                  <IconoAgente agente={a} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.nombre}</span>
                    <span className="block truncate text-sm text-tenue">{a.habilidades.join(" · ")}</span>
                  </span>
                  {actual && <span className="etiqueta shrink-0">Se muda del {actual.numero}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </Dialogo>
      <HistorialJuntas juntas={historial} alumnos={alumnos} paginacion={paginaHistorial} />
    </div>
  );
}
