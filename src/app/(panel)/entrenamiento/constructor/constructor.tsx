"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Copy, Dumbbell, Plus, Save, Trash2, X } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { claseAreaTexto, claseControl, claseSelector } from "@/components/ui/campo";
import { GrupoMenu, MenuAcciones, OpcionMenu } from "@/components/ui/menu";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { Tarjeta, Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { ETIQUETA_TIPO_OBJETIVO } from "@/lib/formato";
import type { Catalogo, EjercicioCatalogo } from "@/lib/entrenamiento/cargar";
import type { RolMuscular } from "@/components/anatomia/mapa-corporal";
import { AvisoEjercicioCondicion, ResumenCondiciones } from "@/components/comunes/aviso-condiciones";
import { avisosDeEjercicio, type AvisoEjercicio, type CondicionAviso } from "@/lib/condiciones";
import {
  ETIQUETA_BLOQUE,
  NOMBRES_DIA,
  TIPOS_BLOQUE,
  esPorRondas,
  letraBloque,
  musculosSugeridos,
  type TipoBloque,
} from "@/lib/entrenamiento/prescripcion";
import { guardarRutina, type ResultadoRutina } from "../acciones";
import type { PlanEntrada } from "@/lib/validaciones/rutina";
import { AsignarRutina, type Asignacion } from "./asignar";
import { ElegirEstructura, minutosDia } from "./ayudas";
import { EditorBloque } from "./bloque";
import { CatalogoEjercicios } from "./catalogo";
import {
  aEntrada,
  bloqueVacio,
  conClavesNuevas,
  diaVacio,
  ejercicioNuevo,
  mover,
  ubicarBloque,
  type EstadoRutina,
} from "./estado";
import { ID_SUGERENCIAS_REPS, SUGERENCIAS_REPS } from "./fila-ejercicio";
import { ICONO_BLOQUE } from "./iconos";
import { ResumenRutina } from "./resumen";

const MAX_DIAS = 7;

const CONSULTA_ESCRITORIO = "(min-width: 1024px)";
const esEscritorio = () => window.matchMedia(CONSULTA_ESCRITORIO).matches;
const suscribirEscritorio = (avisar: () => void) => {
  const consulta = window.matchMedia(CONSULTA_ESCRITORIO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
};

type PropsConstructor = Parameters<typeof Constructor>[0];

/**
 * Con Cache Components, Next no desmonta la página al salir: la esconde (`<Activity>`) y conserva su estado.
 * Aquí eso dejaría un borrador sin guardar al volver a entrar, así que el constructor arranca de cero
 * cada vez que se oculta (la limpieza del efecto corre al esconderse).
 */
export function ConstructorRutina(props: PropsConstructor) {
  const [vez, setVez] = useState(0);
  useLayoutEffect(() => () => setVez((v) => v + 1), []);
  return <Constructor key={vez} {...props} />;
}

function Constructor({
  id,
  inicial,
  catalogo,
  asignacion,
  plan,
  condiciones,
}: {
  /** null = rutina nueva (aún sin guardar). */
  id: string | null;
  inicial: EstadoRutina;
  catalogo: Catalogo;
  /** Datos para asignar la rutina guardada a un alumno (solo rutinas ya creadas). */
  asignacion?: Asignacion;
  /** Editar un plan ya asignado (en vez de una rutina): guarda con esta acción, que conserva los ids. */
  plan?: { guardar: (entrada: PlanEntrada) => Promise<ResultadoRutina> };
  /** Condiciones activas del alumno del plan: avisan en los ejercicios que cargan su zona (no bloquean). */
  condiciones?: { alumno: string; alumnoId: string; lista: CondicionAviso[] };
}) {
  const router = useRouter();
  const [estado, setEstado] = useState(inicial);
  const [sucio, setSucio] = useState(false);
  const [diaActual, setDiaActual] = useState(0);
  /** Clave del bloque que recibe los ejercicios; null = según el tipo de ejercicio. */
  const [destino, setDestino] = useState<string | null>(null);
  /** Quitar un día o un bloque con ejercicios pide confirmación en un diálogo. */
  const [confirmar, setConfirmar] = useState<{ titulo: string; texto: string; boton: string; alConfirmar: () => void } | null>(null);
  // Lo último pedido sigue a la vista mientras el diálogo sale animado.
  const [mostrado, setMostrado] = useState(confirmar);
  if (confirmar && confirmar !== mostrado) setMostrado(confirmar);
  const [panel, setPanel] = useState<"anadir" | "resumen">("anadir");
  const [catalogoMovil, setCatalogoMovil] = useState(false);
  const [descripcionAbierta, setDescripcionAbierta] = useState(Boolean(inicial.descripcion));
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [anuncio, setAnuncio] = useState("");
  const [guardando, iniciar] = useTransition();
  const refBusqueda = useRef<HTMLInputElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  // El catálogo y el resumen se montan una sola vez: en el panel lateral (escritorio) o en el diálogo y la tarjeta (móvil).
  const escritorio = useSyncExternalStore(suscribirEscritorio, esEscritorio, () => true);

  const dia = estado.dias[Math.min(diaActual, estado.dias.length - 1)];

  const infoEjercicio = useMemo(() => new Map(catalogo.ejercicios.map((e) => [e.id, e])), [catalogo.ejercicios]);
  const principalesDe = useMemo(() => {
    const nombre = new Map(catalogo.musculos.map((m) => [m.slug, m.nombre]));
    const mapa = new Map<string, string[]>();
    for (const r of catalogo.relaciones) {
      if (r.rol !== "principal") continue;
      mapa.set(r.ejercicioId, [...(mapa.get(r.ejercicioId) ?? []), nombre.get(r.slug) ?? r.slug]);
    }
    return new Map([...mapa].map(([k, v]) => [k, v.join(", ")]));
  }, [catalogo]);
  const resaltados = useMemo(() => {
    const mapa = new Map<string, Record<string, RolMuscular>>();
    for (const r of catalogo.relaciones) mapa.set(r.ejercicioId, { ...mapa.get(r.ejercicioId), [r.slug]: r.rol });
    return mapa;
  }, [catalogo.relaciones]);
  const resaltadosDe = useCallback((ejercicioId: string) => resaltados.get(ejercicioId) ?? {}, [resaltados]);
  const nombreMusculo = useMemo(() => {
    const nombres = new Map(catalogo.musculos.map((m) => [m.slug, m.nombre]));
    return (slug: string) => nombres.get(slug) ?? slug;
  }, [catalogo.musculos]);
  /** Condiciones que toca cada ejercicio según sus músculos (cualquier rol). */
  const avisosDe = useCallback(
    (ejercicioId: string, lista: CondicionAviso[] | undefined): AvisoEjercicio[] =>
      lista?.length ? avisosDeEjercicio(Object.keys(resaltados.get(ejercicioId) ?? {}), lista) : [],
    [resaltados],
  );
  const listaCondiciones = condiciones?.lista;
  const infoDe = useCallback(
    (ejercicioId: string) => {
      const avisos = avisosDe(ejercicioId, listaCondiciones);
      return {
        nombre: infoEjercicio.get(ejercicioId)?.nombre ?? "Ejercicio no disponible",
        musculos: principalesDe.get(ejercicioId) ?? "",
        resaltados: resaltadosDe(ejercicioId),
        aviso: avisos.length ? <AvisoEjercicioCondicion avisos={avisos} nombreMusculo={nombreMusculo} className="mt-0.5" /> : null,
      };
    },
    [infoEjercicio, principalesDe, resaltadosDe, avisosDe, listaCondiciones, nombreMusculo],
  );
  const nivelCatalogo = useCallback(
    (ejercicioId: string) => {
      const avisos = avisosDe(ejercicioId, listaCondiciones);
      return avisos.length ? { nivel: avisos[0].condicion.nivel, texto: avisos.map((a) => a.condicion.etiqueta).join(", ") } : null;
    },
    [avisosDe, listaCondiciones],
  );
  /** Para el diálogo de asignar: qué condiciones del alumno elegido toca esta rutina y en qué ejercicios. */
  const afectadosPara = useCallback(
    (lista: CondicionAviso[]) => {
      const ejercicios = new Set<string>();
      for (const d of estado.dias)
        for (const b of d.bloques)
          for (const e of b.ejercicios) if (avisosDe(e.ejercicio_id, lista).length) ejercicios.add(infoEjercicio.get(e.ejercicio_id)?.nombre ?? "");
      return [...ejercicios].filter(Boolean);
    },
    [estado.dias, avisosDe, infoEjercicio],
  );

  const enDia = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const b of dia.bloques) for (const e of b.ejercicios) cuenta.set(e.ejercicio_id, (cuenta.get(e.ejercicio_id) ?? 0) + 1);
    return cuenta;
  }, [dia]);

  /** Aplica un cambio sobre una copia del estado (estilo "borrador"). */
  const cambiar = useCallback((receta: (borrador: EstadoRutina) => void) => {
    setEstado((previo) => {
      const borrador = structuredClone(previo);
      receta(borrador);
      return borrador;
    });
    setSucio(true);
    setGuardado(false);
    setError(null);
  }, []);
  const cambiarDia = (receta: (d: EstadoRutina["dias"][number]) => void) =>
    cambiar((b) => receta(b.dias[Math.min(diaActual, b.dias.length - 1)]));

  // Avisa antes de cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, [sucio]);

  // Y antes de irse por un enlace de la app (menú, barra inferior, migas): beforeunload no los ve.
  const [salirA, setSalirA] = useState<string | null>(null);
  useEffect(() => {
    if (!sucio) return;
    const alHacerClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const enlace = (e.target as HTMLElement).closest("a");
      if (!enlace || enlace.target === "_blank" || enlace.hasAttribute("download")) return;
      const destino = new URL(enlace.href, location.href);
      if (destino.origin !== location.origin || destino.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setSalirA(destino.pathname + destino.search + destino.hash);
    };
    document.addEventListener("click", alHacerClic, true);
    return () => document.removeEventListener("click", alHacerClic, true);
  }, [sucio]);

  const guardar = useCallback(() => {
    if (!estado.nombre.trim()) {
      setError(`Escribe el nombre ${plan ? "del plan" : "de la rutina"}.`);
      refNombre.current?.focus();
      return;
    }
    iniciar(async () => {
      let resultado: ResultadoRutina;
      try {
        resultado = plan ? await plan.guardar(aEntrada(estado)) : await guardarRutina(id, aEntrada(estado));
      } catch {
        // Sin red o el servidor no respondió: lo editado sigue aquí, sin perder nada.
        setError("No se pudo guardar: revisa tu conexión. Tus cambios siguen aquí, vuelve a intentarlo.");
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setSucio(false);
      setGuardado(true);
      if (!id) router.replace(`/entrenamiento/rutinas/${resultado.id}`);
    });
  }, [estado, id, plan, router]);

  // Ctrl/Cmd + S guarda.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        guardar();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [guardar]);

  const anadirEjercicio = (ejercicio: EjercicioCatalogo) => {
    const nuevo = ejercicioNuevo(ejercicio, estado.tipo_objetivo);
    const colocar = (d: EstadoRutina["dias"][number]) => {
      let indice = destino ? d.bloques.findIndex((b) => b.clave === destino) : -1;
      if (indice < 0) indice = ubicarBloque(d, ejercicio.tipo);
      d.bloques[indice].ejercicios.push(nuevo);
      return indice;
    };
    // Se ensaya sobre una copia para anunciar dónde cayó (la regla es determinista).
    const muestra = structuredClone(dia);
    const indice = colocar(muestra);
    cambiarDia((d) => void colocar(d));
    setAnuncio(`${ejercicio.nombre} añadido al bloque ${letraBloque(indice)}, ${muestra.bloques[indice].nombre}.`);
  };

  const abrirCatalogo = (bloqueClave: string | null) => {
    setDestino(bloqueClave);
    if (esEscritorio()) {
      setPanel("anadir");
      requestAnimationFrame(() => refBusqueda.current?.focus());
    } else {
      setCatalogoMovil(true);
    }
  };

  const anadirBloque = (tipo: TipoBloque) => {
    const bloque = bloqueVacio(tipo);
    cambiarDia((d) => {
      d.bloques.push(bloque);
    });
    abrirCatalogo(bloque.clave);
  };

  const anadirDia = () => {
    if (estado.dias.length >= MAX_DIAS) return;
    cambiar((b) => {
      b.dias.push(diaVacio(b.dias.length + 1));
    });
    setDiaActual(estado.dias.length);
    setDestino(null);
  };

  const duplicarDia = () => {
    if (estado.dias.length >= MAX_DIAS) return;
    cambiar((b) => {
      const copia = conClavesNuevas(b.dias[diaActual]);
      copia.nombre = `${copia.nombre} (copia)`.slice(0, 60);
      b.dias.splice(diaActual + 1, 0, copia);
    });
    setDiaActual(diaActual + 1);
    setDestino(null);
  };

  const quitarDia = () => {
    const quitar = () => {
      cambiar((b) => {
        b.dias.splice(diaActual, 1);
        if (!b.dias.length) b.dias.push(diaVacio(1));
      });
      setDiaActual(Math.max(0, diaActual - 1));
      setDestino(null);
    };
    const n = dia.bloques.reduce((t, b) => t + b.ejercicios.length, 0);
    if (!n) return quitar();
    setConfirmar({
      titulo: `¿Quitar «${dia.nombre}»?`,
      texto: `Se quitará con sus ${n} ${n === 1 ? "ejercicio" : "ejercicios"}. Si te arrepientes, podrás descartar los cambios sin guardar.`,
      boton: "Quitar día",
      alConfirmar: quitar,
    });
  };

  const moverDia = (direccion: -1 | 1) => {
    cambiar((b) => mover(b.dias, diaActual, diaActual + direccion));
    setDiaActual(diaActual + direccion);
  };

  // Solo se ve cuando el entrenador eligió un bloque; si no, cada ejercicio cae solo en el bloque de su tipo.
  const indiceDestino = destino ? dia.bloques.findIndex((b) => b.clave === destino) : -1;
  const avisoDestino =
    indiceDestino >= 0 ? (
      <p className="muesca flex items-center gap-2 rounded-[var(--radius-control)] bg-hueso/60 py-2 pr-2 pl-3.5 text-sm">
        <span className="min-w-0 flex-1 truncate">
          Añadiendo a{" "}
          <span className="font-medium">
            <span className="font-mono">{letraBloque(indiceDestino)}</span> · {dia.bloques[indiceDestino].nombre}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setDestino(null)}
          aria-label="Dejar de añadir a este bloque"
          className="tactil grid size-7 shrink-0 place-items-center rounded-[var(--radius-chip)] text-tenue transition-[color,background-color,transform] duration-150 hover:bg-superficie hover:text-tinta active:scale-[0.94]"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      </p>
    ) : null;

  const catalogoUI = (
    <CatalogoEjercicios
      catalogo={catalogo}
      principalesDe={principalesDe}
      resaltadosDe={resaltadosDe}
      avisoDe={listaCondiciones?.length ? nivelCatalogo : undefined}
      sugerencia={dia.nombre.trim() ? { dia: dia.nombre.trim(), musculos: musculosSugeridos(dia.nombre) } : null}
      enDia={enDia}
      destino={avisoDestino}
      alAnadir={anadirEjercicio}
      refBusqueda={refBusqueda}
    />
  );

  const totalEjercicios = estado.dias.reduce((t, d) => t + d.bloques.reduce((s, b) => s + b.ejercicios.length, 0), 0);
  // Rutina nueva y aún vacía: se ofrece una estructura de semana para empezar.
  const enBlanco = !id && totalEjercicios === 0 && estado.dias.length === 1 && dia.bloques.length === 0;
  const nombrePorDefecto = !dia.nombre.trim() || /^d[ií]a \d+$/i.test(dia.nombre.trim());
  const minutos = minutosDia(dia.bloques);

  return (
    <>
      <datalist id={ID_SUGERENCIAS_REPS}>
        {SUGERENCIAS_REPS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4">
          {/* Datos generales */}
          <Tarjeta className="space-y-4 p-4 sm:p-5">
            <div>
              <label htmlFor="rutina-nombre" className="etiqueta mb-1.5 block">
                {plan ? "Nombre del plan" : "Nombre de la rutina"}
              </label>
              <input
                ref={refNombre}
                id="rutina-nombre"
                value={estado.nombre}
                onChange={(e) => cambiar((b) => void (b.nombre = e.target.value))}
                placeholder="Ej.: Torso-pierna, 4 días"
                maxLength={120}
                autoFocus={!id}
                className="titulo-display -mx-2 h-12 w-[calc(100%+1rem)] rounded-[var(--radius-control)] border border-transparent bg-transparent px-2 text-[2rem] leading-none transition-[border-color,box-shadow] duration-150 placeholder:text-tenue/60 hover:border-linea focus:border-acento focus:ring-[3px] focus:ring-acento/20 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <div className="w-full sm:w-64">
                <label htmlFor="rutina-objetivo" className="mb-1.5 block text-sm font-medium text-grafito">
                  Objetivo
                </label>
                <select
                  id="rutina-objetivo"
                  value={estado.tipo_objetivo}
                  onChange={(e) => cambiar((b) => void (b.tipo_objetivo = e.target.value))}
                  aria-describedby="rutina-objetivo-ayuda"
                  className={claseSelector}
                >
                  <option value="">Sin objetivo definido</option>
                  {Object.entries(ETIQUETA_TIPO_OBJETIVO).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
              </div>
              <p id="rutina-objetivo-ayuda" className="pb-2.5 text-xs text-tenue">
                Propone las series y descansos de cada ejercicio.
              </p>
              {!descripcionAbierta && (
                <button
                  type="button"
                  onClick={() => setDescripcionAbierta(true)}
                  className="mb-2 ml-auto inline-flex items-center gap-1 rounded-[var(--radius-chip)] text-sm font-medium text-tenue transition-colors duration-150 hover:text-tinta"
                >
                  <Plus aria-hidden className="size-4" /> Descripción
                </button>
              )}
            </div>
            {descripcionAbierta && (
              <div>
                <label htmlFor="rutina-descripcion" className="mb-1.5 block text-sm font-medium text-grafito">
                  Descripción
                </label>
                <textarea
                  id="rutina-descripcion"
                  value={estado.descripcion}
                  onChange={(e) => cambiar((b) => void (b.descripcion = e.target.value))}
                  maxLength={1000}
                  placeholder="Para quién es, cómo progresar, qué cuidar…"
                  className={claseAreaTexto}
                />
              </div>
            )}
          </Tarjeta>

          {enBlanco && (
            <ElegirEstructura
              alElegir={(nombres) => {
                cambiar((b) => {
                  b.dias = nombres.map((nombre, i) => ({ ...diaVacio(i + 1), nombre }));
                });
                setDiaActual(0);
                setDestino(null);
              }}
            />
          )}

          {condiciones && (
            <ResumenCondiciones alumno={condiciones.alumno} condiciones={condiciones.lista} href={`/alumnos/${condiciones.alumnoId}#condiciones`} />
          )}

          {/* Días */}
          <nav aria-label={plan ? "Días del plan" : "Días de la rutina"} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pt-1 pb-1.5 [scrollbar-width:thin]">
            {estado.dias.map((d, i) => {
              const n = d.bloques.reduce((t, b) => t + b.ejercicios.length, 0);
              const activo = i === diaActual;
              return (
                <button
                  key={d.clave}
                  type="button"
                  onClick={() => {
                    setDiaActual(i);
                    setDestino(null);
                  }}
                  aria-current={activo ? "true" : undefined}
                  className={`inline-flex h-11 shrink-0 items-center gap-2.5 rounded-[var(--radius-control)] border pr-3.5 pl-3 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
                    activo
                      ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
                      : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
                  }`}
                >
                  <span className={`cifra text-[0.6875rem] ${activo ? "opacity-60" : "text-tenue"}`}>D{i + 1}</span>
                  <span className="max-w-40 truncate">{d.nombre || `Día ${i + 1}`}</span>
                  <span className={`cifra min-w-5 rounded-[var(--radius-chip)] px-1 text-center text-[0.6875rem] ${activo ? "bg-sobre-tinta/15" : "bg-hueso text-tenue"}`}>{n}</span>
                </button>
              );
            })}
            {estado.dias.length < MAX_DIAS && (
              <button
                type="button"
                onClick={anadirDia}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/70 px-3.5 text-sm font-medium text-tenue transition-[color,border-color,transform] duration-150 ease-salida hover:border-linea-fuerte hover:text-tinta active:scale-[0.97]"
              >
                <Plus aria-hidden className="size-4" /> Día
              </button>
            )}
          </nav>

          <section aria-labelledby="titulo-dia" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="titulo-dia" className="sr-only">
                {dia.nombre}
              </h2>
              <label htmlFor="dia-nombre" className="sr-only">
                Nombre del día
              </label>
              <input
                id="dia-nombre"
                value={dia.nombre}
                onChange={(e) => cambiarDia((d) => void (d.nombre = e.target.value))}
                placeholder="Ej.: Empuje, Pierna, Full body"
                maxLength={60}
                className={`${claseControl} min-w-0 flex-1 font-semibold sm:max-w-xs`}
              />
              {minutos > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm text-tenue" title="Duración estimada de la sesión">
                  <Clock aria-hidden className="size-4" />
                  <span className="cifra">≈{minutos} min</span>
                </span>
              )}
              <MenuAcciones etiqueta={`Acciones del día ${dia.nombre || diaActual + 1}`} className="ml-auto">
                <OpcionMenu icono={Copy} alElegir={duplicarDia} disabled={estado.dias.length >= MAX_DIAS}>
                  Duplicar día
                </OpcionMenu>
                <OpcionMenu icono={ArrowLeft} alElegir={() => moverDia(-1)} disabled={diaActual === 0}>
                  Mover a la izquierda
                </OpcionMenu>
                <OpcionMenu icono={ArrowRight} alElegir={() => moverDia(1)} disabled={diaActual === estado.dias.length - 1}>
                  Mover a la derecha
                </OpcionMenu>
                <GrupoMenu>
                  <OpcionMenu icono={Trash2} alElegir={quitarDia} peligro>
                    Quitar día
                  </OpcionMenu>
                </GrupoMenu>
              </MenuAcciones>
            </div>

            {nombrePorDefecto && (
              <div className="-mt-2 flex flex-wrap items-center gap-1.5">
                <span className="etiqueta mr-1">¿Qué se entrena?</span>
                {NOMBRES_DIA.map((nombre) => (
                  <button
                    key={nombre}
                    type="button"
                    onClick={() => cambiarDia((d) => void (d.nombre = nombre))}
                    className="tactil h-7 rounded-[var(--radius-chip)] border border-linea bg-superficie px-2.5 text-xs font-medium text-grafito transition-[color,border-color,transform] duration-150 hover:border-linea-fuerte hover:text-tinta active:scale-[0.97]"
                  >
                    {nombre}
                  </button>
                ))}
              </div>
            )}

            {dia.bloques.length === 0 ? (
              <Vacio
                icono={<Dumbbell aria-hidden className="size-5" />}
                titulo="Empieza por los ejercicios"
                texto="Búscalos por nombre o por músculo. Cada uno cae en el bloque que le corresponde (calentamiento, fuerza, enfriamiento…) y luego lo ajustas."
                accion={
                  <Boton type="button" onClick={() => abrirCatalogo(null)}>
                    <Plus aria-hidden className="size-4" /> Añadir ejercicios
                  </Boton>
                }
              />
            ) : (
              dia.bloques.map((bloque, i) => (
                <EditorBloque
                  key={bloque.clave}
                  bloque={bloque}
                  indice={i}
                  total={dia.bloques.length}
                  destino={destino === bloque.clave}
                  infoDe={infoDe}
                  alCambiar={(campo, valor) => cambiarDia((d) => void (d.bloques[i][campo] = valor))}
                  alCambiarTipo={(tipo) =>
                    cambiarDia((d) => {
                      const b = d.bloques[i];
                      if (b.nombre === ETIQUETA_BLOQUE[b.tipo]) b.nombre = ETIQUETA_BLOQUE[tipo];
                      if (esPorRondas(tipo) && !esPorRondas(b.tipo)) {
                        // Las rondas parten de las series que ya tenía el primer ejercicio.
                        b.rondas ||= b.ejercicios[0]?.series || "3";
                        b.descanso_segundos ||= "90";
                      }
                      if (!esPorRondas(tipo) && esPorRondas(b.tipo)) {
                        for (const e of b.ejercicios) e.series ||= b.rondas;
                      }
                      b.tipo = tipo;
                    })
                  }
                  alMover={(dir) => cambiarDia((d) => mover(d.bloques, i, i + dir))}
                  alQuitar={() => {
                    const quitar = () => {
                      cambiarDia((d) => void d.bloques.splice(i, 1));
                      if (destino === bloque.clave) setDestino(null);
                    };
                    const n = bloque.ejercicios.length;
                    if (!n) return quitar();
                    setConfirmar({
                      titulo: `¿Quitar el bloque ${letraBloque(i)}?`,
                      texto: `Se quitará con sus ${n} ${n === 1 ? "ejercicio" : "ejercicios"}. Si te arrepientes, podrás descartar los cambios sin guardar.`,
                      boton: "Quitar bloque",
                      alConfirmar: quitar,
                    });
                  }}
                  alCambiarEjercicio={(j, campo, valor) =>
                    cambiarDia((d) => {
                      const e = d.bloques[i].ejercicios[j];
                      if (campo === "unidad_peso") e.unidad_peso = valor === "lb" ? "lb" : "kg";
                      else e[campo] = valor;
                    })
                  }
                  alMoverEjercicio={(desde, hasta) => cambiarDia((d) => mover(d.bloques[i].ejercicios, desde, hasta))}
                  alDuplicarEjercicio={(j) =>
                    cambiarDia((d) => void d.bloques[i].ejercicios.splice(j + 1, 0, conClavesNuevas(d.bloques[i].ejercicios[j])))
                  }
                  alQuitarEjercicio={(j) => cambiarDia((d) => void d.bloques[i].ejercicios.splice(j, 1))}
                  alAnadir={() => abrirCatalogo(bloque.clave)}
                />
              ))
            )}

            {dia.bloques.length > 0 && (
              <MenuAcciones
                etiqueta="Tipo de bloque nuevo"
                texto={
                  <>
                    <Plus aria-hidden className="size-4" /> Añadir bloque
                  </>
                }
                className="w-fit"
              >
                {TIPOS_BLOQUE.map((tipo) => (
                  <OpcionMenu key={tipo} icono={ICONO_BLOQUE[tipo]} alElegir={() => anadirBloque(tipo)}>
                    {ETIQUETA_BLOQUE[tipo]}
                  </OpcionMenu>
                ))}
              </MenuAcciones>
            )}
          </section>

          {/* En móvil el resumen va debajo del día. */}
          {!escritorio && (
            <Tarjeta>
              <details>
                <summary className="etiqueta flex min-h-12 cursor-pointer items-center px-4">Resumen y músculos trabajados</summary>
                <div className="border-t border-linea">
                  <ResumenRutina dias={estado.dias} diaActual={diaActual} catalogo={catalogo} />
                </div>
              </details>
            </Tarjeta>
          )}

          {/* Barra de guardado */}
          <div className="sticky bottom-[var(--alto-barra-inferior)] z-20 -mx-4 border-t border-linea bg-fondo/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-[var(--radius-tarjeta)] lg:border lg:bg-superficie/95 lg:px-4 lg:shadow-flotante">
            {error && (
              <div className="mb-3">
                <Aviso>{error}</Aviso>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="flex items-center gap-2 text-sm text-tenue">
                <span aria-hidden className={`size-2 rounded-[1px] ${sucio ? "bg-aviso" : guardado || id ? "bg-exito" : "bg-tenue/50"}`} />
                {guardando
                  ? "Guardando…"
                  : sucio
                    ? "Cambios sin guardar"
                    : guardado
                      ? plan
                        ? "Guardado"
                        : "Guardada"
                      : id
                        ? "Sin cambios"
                        : "Aún no la guardas"}
                <span className="cifra hidden text-xs sm:inline">
                  · {estado.dias.length} {estado.dias.length === 1 ? "día" : "días"} · {totalEjercicios} ejercicios
                </span>
              </p>
              {/* En el móvil, los dos botones en una sola fila para no tapar el día. */}
              <div className={`w-full gap-2 sm:flex sm:w-auto sm:flex-wrap ${asignacion ? "grid grid-cols-2" : "flex"}`}>
                {asignacion && <AsignarRutina {...asignacion} afectadosPara={afectadosPara} deshabilitado={sucio || !id} />}
                <Boton type="button" onClick={guardar} disabled={guardando || (!sucio && Boolean(id))} title="Ctrl + S" className="max-sm:flex-1">
                  <Save aria-hidden className="size-4" />
                  {guardando ? (
                    "Guardando…"
                  ) : id ? (
                    <>
                      Guardar<span className="hidden sm:inline"> cambios</span>
                    </>
                  ) : (
                    "Guardar rutina"
                  )}
                </Boton>
              </div>
            </div>
          </div>
        </div>

        {/* Panel lateral: añadir ejercicios y resumen. */}
        <aside
          aria-label="Ejercicios y resumen"
          className="hidden overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea lg:sticky lg:top-8 lg:flex lg:max-h-[calc(100dvh-4rem)] lg:flex-col"
        >
          <div className="border-b border-linea p-2"><div className={`${claseSegmentado} flex w-full`} role="tablist" aria-label="Panel">
            {(
              [
                ["anadir", "Añadir ejercicios"],
                ["resumen", "Resumen"],
              ] as const
            ).map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={panel === valor}
                aria-controls={`panel-${valor}`}
                onClick={() => setPanel(valor)}
                className={`${claseSegmento(panel === valor)} flex-1`}
              >
                {texto}
              </button>
            ))}
          </div></div>
          <div id={`panel-${panel}`} role="tabpanel" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {escritorio && (panel === "anadir" ? catalogoUI : <ResumenRutina dias={estado.dias} diaActual={diaActual} catalogo={catalogo} />)}
          </div>
        </aside>
      </div>

      <Dialogo abierto={catalogoMovil && !escritorio} alCerrar={() => setCatalogoMovil(false)} titulo="Añadir ejercicios">
        <div className="-mx-5 -mt-5 max-h-[70dvh] overflow-y-auto">{catalogoUI}</div>
        <Boton type="button" variante="secundario" className="mt-4 w-full" onClick={() => setCatalogoMovil(false)}>
          Listo
        </Boton>
      </Dialogo>
      <DialogoConfirmar
        abierto={confirmar !== null}
        titulo={mostrado?.titulo ?? ""}
        textoConfirmar={<><Trash2 aria-hidden className="size-4" /> {mostrado?.boton}</>}
        alCerrar={() => setConfirmar(null)}
        alConfirmar={() => {
          confirmar?.alConfirmar();
          setConfirmar(null);
        }}
      >
        <p>{mostrado?.texto}</p>
      </DialogoConfirmar>
      <DialogoConfirmar
        abierto={salirA !== null}
        titulo="¿Salir sin guardar?"
        textoConfirmar="Salir sin guardar"
        textoVolver="Seguir editando"
        alCerrar={() => setSalirA(null)}
        alConfirmar={() => {
          const destino = salirA;
          setSucio(false);
          setSalirA(null);
          if (destino) router.push(destino);
        }}
      >
        <p>Tienes cambios en {plan ? "este plan" : "esta rutina"} que no se han guardado. Si sales, se pierden.</p>
      </DialogoConfirmar>
    </>
  );
}
