"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { Copy, Eraser, Undo2 } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { CabeceraTarjeta, claseSegmentado, claseSegmento, Tarjeta } from "@/components/ui/tarjeta";
import {
  alternarTurno,
  celdasDeFranjas,
  dividirCeldas,
  DURACIONES,
  duracionMasUsada,
  franjasDeCeldas,
  hayBordesSueltos,
  pasoPara,
} from "@/lib/reservas";
import { guardarHorario } from "./acciones";
import { GrillaTurnos } from "./grilla";
import { resumirTurnos, ventanaVisible, type Franja } from "./modelo";
import { ResumenTurnos } from "./resumen";

/**
 * Horas libres del entrenador para que sus alumnos reserven desde su app: una grilla de la semana donde
 * cada toque abre o quita un turno completo (con el mouse también se puede arrastrar). Las celdas seguidas
 * forman una franja y cada turno muestra a qué hora empieza, así se ve el último. Se guarda todo junto.
 */
export function TarjetaReservas({ franjas }: { franjas: Franja[] }) {
  // El tamaño de celda y la ventana se fijan al abrir: guardar no debe cambiar la grilla bajo el dedo.
  // Solo se afina a 15 minutos si hace falta para que un turno de 45 quepa justo en celdas enteras.
  const [paso, setPaso] = useState(() => (duracionMasUsada(franjas) % 30 ? 15 : pasoPara(franjas)));
  const inicial = useMemo(() => celdasDeFranjas(franjas, paso), [franjas, paso]);
  const duracionInicial = useMemo(() => duracionMasUsada(franjas), [franjas]);
  const mezcladas = new Set(franjas.map((f) => f.duracion_minutos)).size > 1;
  const [sueltas] = useState(() => hayBordesSueltos(franjas, pasoPara(franjas)));

  const [celdas, setCeldas] = useState<Set<string>>(inicial);
  const [duracion, setDuracion] = useState(duracionInicial);
  const [resultado, setResultado] = useState<{ ok?: boolean; error?: string }>({});
  const [pendiente, iniciar] = useTransition();
  const idDuracion = useId();

  const [[desde, hasta]] = useState(() => ventanaVisible(franjas));
  const filas = useMemo(() => {
    const lista: number[] = [];
    for (let m = desde; m < hasta; m += paso) lista.push(m);
    return lista;
  }, [desde, hasta, paso]);

  const primeraHora = useMemo(() => {
    const minutos = [...inicial].map((c) => Number(c.split("-")[1]));
    return minutos.length ? Math.min(...minutos) : 6 * 60;
  }, [inicial]);

  const nuevas = useMemo(() => franjasDeCeldas(celdas, paso), [celdas, paso]);
  const cambiado =
    JSON.stringify(nuevas) !== JSON.stringify(franjasDeCeldas(inicial, paso)) ||
    (nuevas.length > 0 && duracion !== duracionInicial);

  const resumen = useMemo(() => resumirTurnos(nuevas, duracion, paso), [nuevas, duracion, paso]);
  const totalTurnos = resumen.dias.reduce((n, d) => n + d.bloques.reduce((k, b) => k + b.turnos.length, 0), 0);
  const conSobra = resumen.dias.some((d) => d.bloques.some((b) => b.sobra > 0));
  const sinTurno = resumen.dias.some((d) => d.bloques.some((b) => b.turnos.length === 0));

  // Si sale con cambios sin guardar, el navegador pregunta antes de cerrar o recargar.
  useEffect(() => {
    if (!cambiado) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [cambiado]);

  function marcar(clave: string, valor: boolean) {
    setResultado({});
    setCeldas((antes) => {
      if (antes.has(clave) === valor) return antes;
      const siguiente = new Set(antes);
      if (valor) siguiente.add(clave);
      else siguiente.delete(clave);
      return siguiente;
    });
  }

  function tocar(dia: number, minuto: number) {
    setResultado({});
    setCeldas((antes) => alternarTurno(antes, dia, minuto, { paso, duracion, desde, hasta }));
  }

  function cambiarDuracion(nueva: number) {
    setDuracion(nueva);
    setResultado({});
    if (nueva % paso !== 0) {
      setPaso(15);
      setCeldas((antes) => dividirCeldas(antes, paso, 15));
    }
  }

  function copiarASemana(origen: number) {
    setResultado({});
    setCeldas((antes) => {
      const siguiente = new Set([...antes].filter((c) => !/^[1-5]-/.test(c) || c.startsWith(`${origen}-`)));
      for (const c of antes) {
        if (!c.startsWith(`${origen}-`)) continue;
        const minuto = c.split("-")[1];
        for (let d = 1; d <= 5; d++) siguiente.add(`${d}-${minuto}`);
      }
      return siguiente;
    });
  }

  function guardar() {
    setResultado({});
    iniciar(async () => {
      setResultado(await guardarHorario({ duracion_minutos: duracion, franjas: nuevas }));
    });
  }

  function descartar() {
    setCeldas(inicial);
    setDuracion(duracionInicial);
    setResultado({});
  }

  const primerDiaConHoras = resumen.dias.find((d) => d.bloques.length > 0);

  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-reservas">
        <CabeceraTarjeta id="titulo-reservas" titulo="Horario de reservas" />
        <div className="space-y-5 p-4 sm:p-5">
          <p className="text-sm text-grafito">
            Toca una hora para abrir un turno de {duracion} minutos desde ahí, y tócalo otra vez para quitarlo. Con el mouse
            también puedes arrastrar. Tus alumnos reservan esos turnos desde su app, con al menos 3 horas de anticipación.
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-sm font-medium text-grafito" id={idDuracion}>
              Cada turno dura
            </span>
            <div role="radiogroup" aria-labelledby={idDuracion} className={claseSegmentado}>
              {DURACIONES.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={duracion === d}
                  onClick={() => cambiarDuracion(d)}
                  className={claseSegmento(duracion === d)}
                >
                  <span className="cifra">{d}</span> min
                </button>
              ))}
            </div>
          </div>
          {sueltas && (
            <p className="text-xs text-aviso">
              Algunas de tus franjas no empezaban o terminaban en un cuarto de hora. En la grilla se ven ajustadas hacia adentro, y
              así se guardan si cambias algo.
            </p>
          )}
          {mezcladas && (
            <p className="text-xs text-aviso">
              Tenías franjas con turnos de distinta duración. Al guardar, todas quedan de {duracion} minutos.
            </p>
          )}

          <GrillaTurnos
            celdas={celdas}
            filas={filas}
            inicios={resumen.inicios}
            sobrantes={resumen.sobrantes}
            desplazarA={primeraHora}
            alMarcar={marcar}
            alTocar={tocar}
          />

          <div className="flex flex-wrap items-center gap-2">
            {primerDiaConHoras && (
              <Boton type="button" variante="secundario" className="h-9 px-3" onClick={() => copiarASemana(primerDiaConHoras.valor)}>
                <Copy aria-hidden className="size-4" /> Repetir el {primerDiaConHoras.nombre.toLowerCase()} de lunes a viernes
              </Boton>
            )}
            {celdas.size > 0 && (
              <Boton
                type="button"
                variante="fantasma"
                className="h-9 px-3"
                onClick={() => {
                  setCeldas(new Set());
                  setResultado({});
                }}
              >
                <Eraser aria-hidden className="size-4" /> Borrar todo
              </Boton>
            )}
          </div>

          <ResumenTurnos dias={resumen.dias} total={totalTurnos} duracion={duracion} conSobra={conSobra} />

          {resultado.error && <Aviso>{resultado.error}</Aviso>}
          {sinTurno && !resultado.error && (
            <p className="text-sm text-aviso">Quita o alarga las horas donde no alcanza un turno para poder guardar.</p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-linea pt-4">
            <Boton type="button" onClick={guardar} disabled={!cambiado || pendiente || sinTurno}>
              {pendiente ? "Guardando…" : "Guardar horario"}
            </Boton>
            {cambiado && !pendiente && (
              <Boton type="button" variante="fantasma" onClick={descartar}>
                <Undo2 aria-hidden className="size-4" /> Descartar cambios
              </Boton>
            )}
            <p role="status" className="text-sm">
              {resultado.ok ? (
                <span className="text-exito">Listo, tus alumnos ya ven este horario.</span>
              ) : cambiado ? (
                <span className="text-tenue">Tienes cambios sin guardar.</span>
              ) : null}
            </p>
          </div>
        </div>
      </section>
    </Tarjeta>
  );
}
