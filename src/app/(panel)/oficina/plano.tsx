"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { LIDER } from "@/lib/agentes/catalogo";
import {
  ANCHO_MESA_LIDER,
  BASE_DATOS,
  CABECERA,
  MESA_JUNTAS,
  OFICINA_LIDER,
  PUESTOS,
  SILLAS_FONDO,
  SILLAS_FRENTE,
  SILLA_LIDER,
  centroDe,
  sillaDe,
  type Escena,
  type VistaActor,
} from "./movimiento";
import { ALTO_MURO, CENTRO_SALA, COLUMNAS, type EstadoMonitor, FILAS, VISTA_INICIAL, ZOOM_MAX, encuadre, escalar, iso, limitar, puntos, rombo, subir } from "./isometrico/geometria";
import { BaseDeDatos, Escritorio, FlujoDatos, MesaJuntas, Rack, Respaldo, Silla, Vidrio } from "./isometrico/muebles";
import { Banco, Jaula, Mancuernero, PesasRusas } from "./isometrico/gimnasio";
import { PLANTAS, PantallaSala, Pizarra, Planta, Reloj, Ventanas } from "./isometrico/decoracion";
import { Globo, Personaje, coronilla } from "./isometrico/personajes";
import { Placa, Rejilla } from "./isometrico/piezas";

export function Plano({
  escena,
  puestos,
  seleccionado,
  enJunta,
  minuto,
  alPuesto,
  alAgente,
}: {
  escena: Escena;
  /** Minutos desde la medianoche (hora local), o null antes de hidratar. */
  minuto: number | null;
  /** puesto → agente */
  puestos: Record<string, string>;
  seleccionado: string | null;
  enJunta: boolean;
  /** Puesto tocado (o "lider" para su oficina). */
  alPuesto: (puesto: string) => void;
  alAgente: (id: string) => void;
}) {
  const [a, b, c, d] = [iso(0, 0), iso(COLUMNAS, 0), iso(COLUMNAS, FILAS), iso(0, FILAS)];
  const { actores, t } = escena;
  const svg = useRef<SVGSVGElement>(null);
  const [vista, setVista] = useState(VISTA_INICIAL);
  const arrastre = useRef<{ x: number; y: number; cx: number; cy: number; movido: boolean } | null>(null);
  const tragarClic = useRef(false);

  // Al empezar una junta con el plano ampliado, se lleva la vista a la sala.
  const [juntaPrevia, setJuntaPrevia] = useState(enJunta);
  if (enJunta !== juntaPrevia) {
    setJuntaPrevia(enJunta);
    if (enJunta && vista.z > 1) setVista(limitar({ z: vista.z, cx: CENTRO_SALA.x, cy: CENTRO_SALA.y }));
  }

  // Pellizco del trackpad (o Ctrl + rueda): acerca hacia el puntero. Sin Ctrl, la rueda desplaza la página.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const alRodar = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const caja = el.getBoundingClientRect();
      setVista((v) => {
        const vb = encuadre(v);
        const foco = { x: vb.x + ((e.clientX - caja.left) / caja.width) * vb.w, y: vb.y + ((e.clientY - caja.top) / caja.height) * vb.h };
        return escalar(v, Math.exp(-e.deltaY * 0.01), foco);
      });
    };
    el.addEventListener("wheel", alRodar, { passive: false });
    return () => el.removeEventListener("wheel", alRodar);
  }, []);

  const vb = encuadre(vista);
  const deAgente = (id?: string) => actores.find((v) => v.agente.id === id);
  const monitor = (v?: VistaActor): EstadoMonitor =>
    !v ? "apagado" : v.enCasa ? (v.trabajando ? "trabajando" : "libre") : v.estado === "listo" ? "listo" : "apagado";

  // Todo lo que tiene altura se ordena por profundidad (c + r): lo cercano tapa lo lejano.
  const objetos: { clave: number; nodo: ReactNode }[] = [];
  const poner = (clave: number, nodo: ReactNode) => objetos.push({ clave, nodo });

  for (const p of PUESTOS) {
    const centro = centroDe(p);
    const silla = sillaDe(centro);
    const ocupante = deAgente(puestos[p.id]);
    poner(silla.c + silla.r - 0.05, <Silla key={`s${p.id}`} punto={silla} />);
    poner(
      centro.c + centro.r,
      <Escritorio
        key={p.id}
        centro={centro}
        silla={silla}
        etiqueta={ocupante ? `Puesto ${p.numero}: ${ocupante.agente.nombre}` : `Puesto ${p.numero} libre: sentar a un agente`}
        ocupado={Boolean(puestos[p.id])}
        monitor={monitor(ocupante)}
        deshabilitado={enJunta}
        alAbrir={() => alPuesto(p.id)}
      />,
    );
  }
  poner(SILLA_LIDER.c + SILLA_LIDER.r - 0.05, <Silla key="slider" punto={SILLA_LIDER} />);
  poner(
    OFICINA_LIDER.c + OFICINA_LIDER.r,
    <Escritorio
      key="lider"
      centro={OFICINA_LIDER}
      silla={SILLA_LIDER}
      ancho={ANCHO_MESA_LIDER}
      etiqueta="Oficina del líder"
      ocupado
      monitor={monitor(deAgente(LIDER.id))}
      deshabilitado={enJunta}
      alAbrir={() => alPuesto(LIDER.id)}
      dosPantallas
    />,
  );

  // Sala de juntas: sillas del fondo, mesa, respaldos de las sillas del frente y la cabecera.
  for (const s of SILLAS_FONDO) poner(s.c + s.r - 0.05, <Silla key={`f${s.c}`} punto={s} />);
  poner(MESA_JUNTAS.c + MESA_JUNTAS.dc / 2 + MESA_JUNTAS.r + MESA_JUNTAS.dr / 2 + 0.02, <MesaJuntas key="mesa" conPapeles={enJunta} />);
  for (const s of SILLAS_FRENTE) poner(s.c + s.r + 0.05, <Respaldo key={`r${s.c}`} punto={s} />);
  poner(CABECERA.c + CABECERA.r - 0.05, <Silla key="cabecera" punto={CABECERA} />);
  poner(14.3, <Vidrio key="vidrio" desde={iso(8, 5)} hasta={iso(12, 5)} />);

  // Servidores y base de datos
  [7.15, 8.05, 8.95].forEach((r, i) => poner(0.47 + r + 0.4, <Rack key={`rack${r}`} r={r} activo={escena.consultando} desfase={i} />));
  poner(BASE_DATOS.c + BASE_DATOS.r, <BaseDeDatos key="bd" activo={escena.consultando} />);

  // Gimnasio
  poner(10.2 + 6.7, <Banco key="banco" />);
  poner(18, <Jaula key="jaula-fondo" parte="fondo" />);
  poner(19, <Jaula key="jaula-frente" parte="frente" />);
  poner(11.45 + 7.05, <Mancuernero key="mancuernas" />);
  poner(18.3, <PesasRusas key="pesas" />);

  // Plantas
  for (const [pc, pr, tipo] of PLANTAS) poner(pc + pr, <Planta key={`pl${pc}-${pr}`} c={pc} r={pr} tipo={tipo} />);

  // Agentes
  for (const v of actores)
    poner(v.c + v.r + 0.01, <Personaje key={`agente-${v.agente.id}`} v={v} t={t} seleccionado={v.agente.id === seleccionado} alTocar={() => alAgente(v.agente.id)} />);

  objetos.sort((p, q) => p.clave - q.clave);

  const consultando = actores.filter((v) => v.trabajando);

  return (
    <div className="relative">
    <svg
      ref={svg}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      className={`mx-auto block h-auto w-full select-none ${vista.z > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
      // Ampliado, arrastrar mueve el plano; sin zoom, el dedo sigue desplazando la página.
      style={{ touchAction: vista.z > 1 ? "none" : "pan-y" }}
      role="group"
      aria-label="Plano de la oficina"
      onPointerDown={(e) => {
        if (e.button !== 0 || vista.z === 1) return;
        arrastre.current = { x: e.clientX, y: e.clientY, cx: vista.cx, cy: vista.cy, movido: false };
      }}
      onPointerMove={(e) => {
        const ar = arrastre.current;
        if (!ar) return;
        const dx = e.clientX - ar.x;
        const dy = e.clientY - ar.y;
        if (!ar.movido && Math.hypot(dx, dy) < 5) return;
        if (!ar.movido) e.currentTarget.setPointerCapture(e.pointerId);
        ar.movido = true;
        const escala = vb.w / e.currentTarget.getBoundingClientRect().width;
        setVista((v) => limitar({ z: v.z, cx: ar.cx - dx * escala, cy: ar.cy - dy * escala }));
      }}
      onPointerUp={() => {
        // Si fue un arrastre, el clic que viene después no debe abrir un puesto.
        tragarClic.current = Boolean(arrastre.current?.movido);
        arrastre.current = null;
      }}
      onPointerCancel={() => (arrastre.current = null)}
      onClickCapture={(e) => {
        if (!tragarClic.current) return;
        tragarClic.current = false;
        e.stopPropagation();
      }}
    >
      {/* Muros del fondo y lo que cuelga en ellos */}
      <polygon points={puntos(a, b, subir(b, ALTO_MURO), subir(a, ALTO_MURO))} fill="var(--iso-muro-a)" />
      <polygon points={puntos(a, d, subir(d, ALTO_MURO), subir(a, ALTO_MURO))} fill="var(--iso-muro-b)" />
      <Ventanas />
      <Reloj minuto={minuto} />
      <Pizarra />
      <PantallaSala lineas={escena.pantalla} />

      {/* Piso: oficina abierta, alfombra de la sala, caucho del gimnasio y piso técnico de los datos */}
      <polygon points={puntos(a, b, c, d)} fill="var(--iso-piso)" />
      <Rejilla c={0} r={0} dc={COLUMNAS} dr={FILAS} paso={1} />
      <polygon points={rombo(7, 0, 5, 5)} fill="var(--iso-alfombra)" />
      <polygon points={rombo(7, 6, 5, 4)} fill="var(--iso-goma)" />
      <Rejilla c={7} r={6} dc={5} dr={4} paso={0.5} />
      <polygon points={rombo(0, 7, 3.2, 3)} fill="var(--iso-tecnico)" />
      <Rejilla c={0} r={7} dc={3.2} dr={3} paso={0.4} />
      <polygon points={rombo(3.8, 7.3, 2, 2)} fill="var(--iso-alfombra)" />
      <polygon points={rombo(7.6, 8.4, 1.1, 1)} fill="var(--iso-tapete)" />
      {/* Mampara lateral de la sala (detrás de todo lo que hay dentro) */}
      <Vidrio desde={iso(7, 0)} hasta={iso(7, 5)} />

      {objetos.map((o) => o.nodo)}

      {/* Encima de todo: nombres, globos y la consulta a la base de datos */}
      {PUESTOS.filter((p) => !puestos[p.id]).map((p) => (
        <Placa key={p.id} en={iso(centroDe(p).c, centroDe(p).r)} texto="Libre" tenue alTocar={enJunta ? undefined : () => alPuesto(p.id)} />
      ))}
      {actores.map((v) => {
        // Sentado en su escritorio, el nombre va bajo la mesa; si no, bajo los pies.
        const centro = v.enCasa ? (v.agente.id === LIDER.id ? OFICINA_LIDER : v.puesto ? centroDe(PUESTOS.find((p) => p.id === v.puesto)!) : null) : null;
        const en = centro ? iso(centro.c, centro.r) : { x: iso(v.c, v.r).x, y: iso(v.c, v.r).y - 14 };
        return <Placa key={v.agente.id} en={en} texto={v.agente.nombre} seleccionado={v.agente.id === seleccionado} alTocar={() => alAgente(v.agente.id)} />;
      })}
      {escena.consultando && consultando.map((v) => <FlujoDatos key={v.agente.id} hacia={{ x: iso(v.c, v.r).x, y: coronilla(v) + 4 }} />)}
      {actores.map((v) => {
        const texto = v.globo || (v.trabajando ? "…" : "");
        return texto ? <Globo key={v.agente.id} v={v} texto={texto} /> : null;
      })}
    </svg>

    <div className="absolute right-2 bottom-2 flex items-center gap-0.5 rounded-[var(--radius-control)] bg-superficie/90 p-0.5 ring-1 ring-linea">
      <BotonZoom etiqueta="Alejar" disabled={vista.z <= 1} onClick={() => setVista((v) => escalar(v, 1 / 1.4))}>
        <ZoomOut aria-hidden className="size-4" />
      </BotonZoom>
      <span className="cifra w-11 text-center text-xs text-tenue" aria-live="polite">
        {Math.round(vista.z * 100)} %
      </span>
      <BotonZoom etiqueta="Acercar" disabled={vista.z >= ZOOM_MAX} onClick={() => setVista((v) => escalar(v, 1.4))}>
        <ZoomIn aria-hidden className="size-4" />
      </BotonZoom>
      <BotonZoom etiqueta="Ver toda la oficina" disabled={vista.z === 1} onClick={() => setVista(VISTA_INICIAL)}>
        <Maximize aria-hidden className="size-4" />
      </BotonZoom>
    </div>
    </div>
  );
}

function BotonZoom({ etiqueta, children, ...props }: React.ComponentProps<"button"> & { etiqueta: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      className="grid size-8 place-items-center rounded-[calc(var(--radius-control)-2px)] text-grafito transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.94] disabled:opacity-40 disabled:hover:bg-transparent disabled:active:scale-100"
      {...props}
    >
      {children}
    </button>
  );
}
