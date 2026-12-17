"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Monitor, PartyPopper, Rocket, Smartphone, Trash2 } from "lucide-react";
import { AnimatePresence, LazyMotion, domMax, m, useReducedMotion } from "motion/react";
import { VistaPaginaPublica } from "@/components/pagina-publica/vista";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { claseControl } from "@/components/ui/campo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { Tarjeta, claseSegmento } from "@/components/ui/tarjeta";
import { nombrePublico, urlFoto } from "@/lib/pagina-publica/contenido";
import type { PaginaPublica } from "@/lib/supabase/tipos-bd";
import { eliminarPagina, enlaceSubidaPortada, guardarPagina, type EstadoPagina } from "../acciones";
import { AjustarFoto } from "@/components/comunes/ajustar-foto";
import { PASOS, aEntrada, aPagina, desdeInicial, esPaso, pasoCompleto, pasoDeError, serializar, type Borrador, type Inicial, type Paso } from "./modelo";
import { PasoConfianza, PasoContacto, PasoDiseno, PasoOferta, PasoPortada, PasoPublicar, type PropsPaso } from "./pasos";

const sinSuscripcion = () => () => {};

/** Dónde está, en la vista previa, lo que se edita en cada paso (la vista previa lo lleva a la vista). */
const DESTINO_PASO: Record<Paso, string[]> = {
  portada: ["#portada"],
  oferta: ["#titulo-metodos", "#titulo-sobre"],
  confianza: ["#titulo-testimonios", "#titulo-sobre"],
  contacto: ["#llamada", "#empezar"],
  diseno: ["#portada"],
  publicar: ["#portada"],
};

/**
 * Cambio de paso: el contenido nuevo entra por el lado hacia el que se avanza y el anterior sale por el
 * contrario (adelante → entra por la derecha). `custom` lleva la dirección también a la salida.
 */
const variantesPaso = {
  entra: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  quieto: { opacity: 1, x: 0, transition: { duration: 0.28, ease: CURVA_SALIDA } },
  sale: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: 0.16, ease: CURVA_SALIDA } }),
};

/**
 * Crear y editar la página pública, por pasos: portada → qué ofreces → confianza → contacto → diseño →
 * publicar. Mientras la página no está publicada es un asistente (cada paso se guarda como borrador al
 * seguir y el último la publica); ya publicada, los mismos pasos son secciones y los cambios se guardan
 * con la barra de abajo. La vista previa es la página real, en vivo. El paso va en la URL (?paso=).
 */
export function EditorPagina({
  inicial,
  entrenadores,
  editable,
}: {
  inicial: Inicial;
  entrenadores: PaginaPublica["entrenadores"];
  /** Solo propietario o admin pueden cambiarla. */
  editable: boolean;
}) {
  const [b, setB] = useState<Borrador>(() => desdeInicial(inicial));
  const [guardado, setGuardado] = useState(() => serializar(desdeInicial(inicial)));
  const [publicada, setPublicada] = useState(inicial.pagina_publica);
  const [recienPublicada, setRecienPublicada] = useState(false);
  const [estado, setEstado] = useState<EstadoPagina>({});
  const [guardando, iniciar] = useTransition();
  const [subiendo, setSubiendo] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [pestana, setPestana] = useState<"editar" | "ver">("editar");
  const [dispositivo, setDispositivo] = useState<"computador" | "celular">("computador");
  const [direccion, setDireccion] = useState(1);
  const previa = useRef<HTMLDivElement>(null);
  const quieto = useReducedMotion();
  const archivo = useRef<HTMLInputElement>(null);
  const tarjeta = useRef<HTMLDivElement>(null);
  // Foto elegida que aún se está encuadrando (no se sube hasta confirmar el ajuste).
  const [porAjustar, setPorAjustar] = useState<File | null>(null);
  const origen = useSyncExternalStore(sinSuscripcion, () => location.origin, () => "");

  // Creando: se empieza por el primer paso sin completar.
  const parametro = useSearchParams().get("paso");
  const [paso, setPaso] = useState<Paso>(() => {
    if (esPaso(parametro)) return parametro;
    if (inicial.pagina_publica) return "portada";
    const b0 = desdeInicial(inicial);
    return PASOS.slice(0, 4).find((p) => !pasoCompleto(b0, p.id))?.id ?? "diseno";
  });

  const creando = !publicada;
  const indice = PASOS.findIndex((p) => p.id === paso);
  const info = PASOS[indice];
  const sinGuardar = serializar(b) !== guardado;
  // Tras guardar, la barra confirma "Guardado" un momento y se va (antes se quedaba fija para siempre).
  const [confirmado, setConfirmado] = useState(false);
  useEffect(() => {
    if (!confirmado) return;
    const t = setTimeout(() => setConfirmado(false), 1800);
    return () => clearTimeout(t);
  }, [confirmado]);
  const errores = estado.errores ?? {};
  const enlace = `${origen}/e/${publicada ? guardadoSlug(guardado, b.slug) : b.slug}`;
  const quien = entrenadores[0]?.nombres || nombrePublico(entrenadores);

  const cambiar = <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => setB((x) => ({ ...x, [campo]: valor }));

  const irA = (destino: Paso) => {
    setDireccion(PASOS.findIndex((p) => p.id === destino) >= PASOS.findIndex((p) => p.id === paso) ? 1 : -1);
    setPaso(destino);
    setPestana("editar");
    // La URL guarda el paso (recargar o compartir lleva al mismo) sin pedir la página otra vez al servidor.
    window.history.replaceState(null, "", `?paso=${destino}`);
    if (tarjeta.current && tarjeta.current.getBoundingClientRect().top < 0) tarjeta.current.scrollIntoView({ block: "start" });
  };

  /** Guarda el borrador tal cual (o publicándolo). Si algo no valida, lleva al paso del primer error. */
  const guardar = (opciones: { publicar?: boolean; luego?: () => void } = {}) =>
    iniciar(async () => {
      const publicar = opciones.publicar ?? b.pagina_publica;
      const resultado = await guardarPagina(aEntrada(b, publicar));
      setEstado(resultado);
      if (!resultado.ok) {
        const conError = resultado.errores && pasoDeError(resultado.errores);
        if (conError && conError !== paso) irA(conError);
        return;
      }
      const final = { ...b, pagina_publica: publicar };
      setB(final);
      setGuardado(serializar(final));
      setConfirmado(!opciones.publicar);
      if (opciones.publicar) {
        setPublicada(true);
        setRecienPublicada(true);
      }
      opciones.luego?.();
    });

  const siguiente = () => {
    const destino = PASOS[indice + 1]?.id;
    if (!destino) return;
    // Creando, cada paso se guarda como borrador (sin publicar) para no perder nada.
    if (creando && sinGuardar) guardar({ luego: () => irA(destino) });
    else irA(destino);
  };

  /** Sube el recorte ya ajustado (WebP) y lo deja como portada del borrador. */
  const subirFoto = async (recorte: Blob) => {
    setSubiendo(true);
    setEstado({});
    try {
      // El servidor da un enlace firmado y la foto va directo a Storage (sin el cliente de Supabase aquí).
      const destino = await enlaceSubidaPortada();
      if ("error" in destino) throw new Error(destino.error);
      const respuesta = await fetch(destino.url, {
        method: "PUT",
        body: recorte,
        headers: { "content-type": "image/webp", "cache-control": "max-age=3600", "x-upsert": "false" },
      });
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      cambiar("foto_ruta", destino.ruta);
    } catch {
      setEstado({ error: "No se pudo subir la foto. Prueba con otra imagen (JPG, PNG o WebP)." });
    } finally {
      setSubiendo(false);
    }
  };

  /** Volver a encuadrar la portada actual: se descarga y se abre en el ajuste como si se hubiera elegido. */
  const reajustar = async () => {
    try {
      const respuesta = await fetch(urlFoto(b.foto_ruta)!);
      if (!respuesta.ok) throw new Error();
      setPorAjustar(new File([await respuesta.blob()], "portada.webp", { type: "image/webp" }));
    } catch {
      setEstado({ error: "No se pudo abrir la foto para ajustarla. Prueba a subirla de nuevo." });
    }
  };

  // La vista previa acompaña al paso: se desplaza hasta la parte de la página que se está editando.
  useEffect(() => {
    const caja = previa.current;
    if (!caja || caja.offsetParent === null) return;
    const destino = DESTINO_PASO[paso].map((sel) => caja.querySelector<HTMLElement>(sel)).find(Boolean);
    const arriba = destino ? destino.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop - 12 : 0;
    caja.scrollTo({ top: paso === "portada" || paso === "diseno" || paso === "publicar" ? 0 : Math.max(0, arriba), behavior: quieto ? "auto" : "smooth" });
  }, [paso, pestana, dispositivo, quieto]);

  if (!editable) {
    return <Tarjeta className="p-5 text-sm text-tenue">Solo el propietario o un administrador del espacio puede editar la página pública.</Tarjeta>;
  }

  const props: PropsPaso = { b, cambiar, actualizar: setB, errores, creando };
  const contenido: Record<Paso, React.ReactNode> = {
    portada: <PasoPortada {...props} foto={{ subiendo, elegir: () => archivo.current?.click(), reajustar }} />,
    oferta: <PasoOferta {...props} />,
    confianza: <PasoConfianza {...props} />,
    contacto: <PasoContacto {...props} />,
    diseno: <PasoDiseno {...props} />,
    publicar: <PasoPublicar {...props} enlace={enlace} quien={quien} publicada={publicada} irA={irA} />,
  };

  const siguientePaso = PASOS[indice + 1];

  return (
    // Este editor usa animaciones de diseño (`layout`): carga su paquete solo aquí, no en toda la app.
    <LazyMotion features={domMax}>
    <div className="pb-28">
      <Pasos actual={paso} b={b} irA={irA} />

      <nav aria-label="Editor o vista previa" className="relative mb-4 grid grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-1 lg:hidden">
        <span
          aria-hidden
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-[calc(var(--radius-control)-2px)] bg-tinta transition-transform duration-300 ease-salida ${pestana === "ver" ? "translate-x-full" : ""}`}
        />
        {(["editar", "ver"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={pestana === p}
            onClick={() => setPestana(p)}
            className={`relative h-9 rounded-[calc(var(--radius-control)-2px)] text-sm transition-[color,transform] duration-200 ease-salida active:scale-[0.97] ${pestana === p ? "font-medium text-sobre-tinta" : "text-grafito"}`}
          >
            {p === "editar" ? "Editar" : "Vista previa"}
          </button>
        ))}
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] xl:gap-8">
        <div className={`min-w-0 space-y-4 ${pestana === "ver" ? "hidden lg:block" : ""}`}>
          <AnimatePresence initial={false}>
            {estado.error && (
              <m.div key="error" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: CURVA_SALIDA }}>
                <Aviso>{estado.error}</Aviso>
              </m.div>
            )}
          </AnimatePresence>
          {recienPublicada && paso === "publicar" && <Celebracion />}

          <Tarjeta className="scroll-mt-4 overflow-hidden" ref={tarjeta}>
            <section aria-labelledby="titulo-paso">
              {/* Encabezado y contenido cambian juntos, como una sola hoja que se desliza. */}
              <AnimatePresence mode="popLayout" initial={false} custom={direccion}>
                <m.div key={paso} custom={direccion} variants={variantesPaso} initial="entra" animate="quieto" exit="sale">
                  <div className="flex items-start gap-4 border-b border-linea px-5 pt-5 pb-4">
                    <span aria-hidden className="cifra-display -mt-1 text-[2.6rem] leading-none text-tenue/60 tabular-nums">
                      {String(indice + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="etiqueta tabular-nums">
                        Paso {indice + 1} de {PASOS.length}
                      </p>
                      <h2 id="titulo-paso" className="titulo-display mt-1 text-[1.875rem] leading-none">
                        {paso === "publicar" && publicada ? "Tu enlace y cómo compartirlo" : info.titulo}
                      </h2>
                      <p className="mt-1 text-sm text-tenue">{info.texto}</p>
                    </div>
                  </div>
                  <div className="p-5">{contenido[paso]}</div>
                </m.div>
              </AnimatePresence>
              <div className="flex items-center justify-between gap-2 border-t border-linea bg-hueso/25 px-5 py-4">
                <Boton type="button" variante="fantasma" className="group px-3" disabled={indice === 0 || guardando} onClick={() => irA(PASOS[indice - 1].id)}>
                  <ArrowLeft aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:-translate-x-0.5" /> Anterior
                </Boton>
                {paso !== "publicar" ? (
                  <Boton type="button" variante={creando ? "primario" : "secundario"} className="group min-w-0" disabled={guardando || subiendo} onClick={siguiente}>
                    <TextoCambiante clave={guardando ? "guardando" : creando && sinGuardar ? "guardar" : "seguir"}>
                      {guardando ? (
                        <>
                          <LoaderCircle aria-hidden className="size-4 animate-spin" /> Guardando…
                        </>
                      ) : (
                        <>
                          <span className="truncate">
                            {creando && sinGuardar ? "Guardar y seguir" : <>Siguiente<span className="hidden sm:inline">: {siguientePaso?.corto}</span></>}
                          </span>
                          <ArrowRight aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:translate-x-0.5" />
                        </>
                      )}
                    </TextoCambiante>
                  </Boton>
                ) : creando ? (
                  <Boton type="button" className="group" disabled={guardando || subiendo} onClick={() => guardar({ publicar: true })}>
                    <TextoCambiante clave={guardando ? "publicando" : "publicar"}>
                      {guardando ? (
                        <>
                          <LoaderCircle aria-hidden className="size-4 animate-spin" /> Publicando…
                        </>
                      ) : (
                        <>
                          <Rocket aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /> Publicar mi página
                        </>
                      )}
                    </TextoCambiante>
                  </Boton>
                ) : null}
              </div>
            </section>
          </Tarjeta>

          {paso === "publicar" && (publicada || inicial.titular || inicial.presentacion || inicial.foto_ruta) && (
            <section aria-labelledby="sec-eliminar" className="rounded-[var(--radius-tarjeta)] border border-dashed border-linea p-4">
              <h2 id="sec-eliminar" className="text-sm font-semibold">Eliminar página</h2>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-xs text-sm text-tenue">La apaga y borra su contenido y su foto. Las solicitudes que ya recibiste se conservan.</p>
                <Boton type="button" variante="peligro" onClick={() => setEliminando(true)}>
                  <Trash2 aria-hidden className="size-4" /> Eliminar
                </Boton>
              </div>
            </section>
          )}
        </div>

        {/* Vista previa: la misma página que verá el visitante, a escala, dentro de un marco de navegador. */}
        <div className={`min-w-0 lg:sticky lg:top-6 ${pestana === "editar" ? "hidden lg:block" : ""}`}>
          <div className="mb-2 hidden items-center justify-between gap-3 lg:flex">
            <p className="etiqueta inline-flex items-center gap-2">
              <span aria-hidden className="size-1.5 rounded-[var(--radius-control)] bg-exito" />
              Vista previa en vivo
            </p>
            <div role="group" aria-label="Ver como" className="relative grid grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-0.5">
              <span
                aria-hidden
                className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-[calc(var(--radius-control)-2px)] bg-superficie ring-1 ring-linea transition-transform duration-300 ease-salida ${
                  dispositivo === "celular" ? "translate-x-full" : ""
                }`}
              />
              {(["computador", "celular"] as const).map((d) => {
                const Icono = d === "computador" ? Monitor : Smartphone;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={dispositivo === d}
                    onClick={() => setDispositivo(d)}
                    className={`relative inline-flex h-7 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs transition-[color,transform] duration-200 ease-salida active:scale-[0.96] ${
                      dispositivo === d ? "font-medium text-tinta" : "text-tenue hover:text-tinta"
                    }`}
                  >
                    <Icono aria-hidden className="size-3.5" /> {d === "computador" ? "Computador" : "Celular"}
                  </button>
                );
              })}
            </div>
          </div>
          <div className={`overflow-hidden border border-linea bg-hueso/40 shadow-filo ${dispositivo === "celular" ? "rounded-[1.75rem] lg:mx-auto lg:max-w-[26rem]" : "rounded-[var(--radius-elevada)]"}`}>
            {/* Barra de navegador: la dirección real del enlace, para leerla como la página publicada. */}
            <div aria-hidden className="hidden items-center gap-3 border-b border-linea px-4 py-2.5 lg:flex">
              {dispositivo === "computador" && (
                <span className="flex gap-1.5">
                  <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
                  <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
                  <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
                </span>
              )}
              <span className="min-w-0 flex-1 truncate rounded-[var(--radius-control)] bg-fondo/70 px-3 py-1 text-center text-xs text-tenue tabular-nums">
                {enlace.replace(/^https?:\/\//, "")}
              </span>
            </div>
            <div ref={previa} data-sin-revelar className="bg-fondo [contain:paint] lg:max-h-[calc(100dvh-9.5rem)] lg:overflow-y-auto lg:overscroll-contain">
              {/* Al cambiar de dispositivo la página se funde (no se estira): no hay un ancho intermedio que mirar. */}
              <m.div
                key={dispositivo}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25, ease: CURVA_SALIDA }}
                className={`pointer-events-none origin-top ${dispositivo === "celular" ? "lg:[zoom:0.9]" : "lg:[zoom:0.62]"}`}
                aria-label="Vista previa de la página pública"
                role="img"
              >
                <VistaPaginaPublica datos={aPagina(b, entrenadores)} formulario={<FormularioDeMuestra />} />
              </m.div>
            </div>
          </div>
        </div>
      </div>

      <input name="foto_portada"
        ref={archivo}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Elegir foto de portada"
        onChange={(e) => {
          // Primero se ajusta; se sube al confirmar. Limpiar el campo permite elegir la misma foto otra vez.
          if (e.target.files?.[0]) setPorAjustar(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <AjustarFoto
        archivo={porAjustar}
        alCancelar={() => setPorAjustar(null)}
        alConfirmar={(recorte) => {
          setPorAjustar(null);
          void subirFoto(recorte);
        }}
      />

      {/* Ya publicada: barra de guardado siempre a mano mientras haya cambios. */}
      <AnimatePresence>
        {publicada && (sinGuardar || confirmado) && (
          <m.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            className="fixed inset-x-0 bottom-[calc(var(--alto-barra-inferior)+0.75rem)] z-30 flex justify-center px-4 lg:bottom-6"
          >
            <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-[var(--radius-control)] border border-linea bg-superficie/95 py-2 pr-2 pl-5 shadow-flotante backdrop-blur-md">
              <span role="status" className="relative min-w-0 text-sm">
                <TextoCambiante clave={sinGuardar ? "pendiente" : "guardado"}>
                  {sinGuardar ? (
                    <>
                      <span aria-hidden className="size-1.5 shrink-0 rounded-[var(--radius-control)] bg-aviso" /> Tienes cambios sin guardar
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-exito">
                      <Check aria-hidden className="size-4" /> Guardado
                    </span>
                  )}
                </TextoCambiante>
              </span>
              <Boton type="button" disabled={!sinGuardar || guardando || subiendo} onClick={() => guardar()}>
                <TextoCambiante clave={guardando ? "guardando" : "guardar"}>
                  {guardando ? (
                    <>
                      <LoaderCircle aria-hidden className="size-4 animate-spin" /> Guardando…
                    </>
                  ) : (
                    "Guardar cambios"
                  )}
                </TextoCambiante>
              </Boton>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <DialogoConfirmar
        abierto={eliminando}
        titulo="¿Eliminar tu página pública?"
        textoConfirmar={<><Trash2 aria-hidden className="size-4" /> Eliminar página</>}
        pendiente={guardando}
        alCerrar={() => setEliminando(false)}
        alConfirmar={() =>
          iniciar(async () => {
            const resultado = await eliminarPagina();
            setEliminando(false);
            setEstado(resultado.ok ? {} : resultado);
            if (resultado.ok) {
              const vacia = desdeInicial({
                ...inicial,
                pagina_publica: false,
                titular: null,
                presentacion: null,
                foto_ruta: null,
                metodos: [],
                modalidad: null,
                ubicacion: null,
                experiencia_anos: null,
                certificaciones: null,
                instagram: null,
                whatsapp: null,
                testimonios: [],
                respuesta_horas: null,
                oferta_inicial: null,
                diseno: {},
                slug: b.slug,
              });
              setB(vacia);
              setGuardado(serializar(vacia));
              setPublicada(false);
              setRecienPublicada(false);
              irA("portada");
            }
          })
        }
      >
        <p>Se apagará el enlace y se borrarán la foto, los textos, los testimonios y los métodos. No se puede deshacer.</p>
        <p className="mt-2 text-tenue">Tu enlace y las solicitudes que ya recibiste se conservan.</p>
      </DialogoConfirmar>
    </div>
    </LazyMotion>
  );
}

/**
 * Un texto que cambia de estado (Guardar → Guardando… → Guardado): el anterior se va hacia arriba y el
 * nuevo llega desde abajo con un poco de desenfoque, para leerse como un solo texto que cambia.
 */
function TextoCambiante({ clave, children }: { clave: string; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={clave}
        initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
        transition={{ duration: 0.2, ease: CURVA_SALIDA }}
        className="inline-flex min-w-0 items-center gap-2"
      >
        {children}
      </m.span>
    </AnimatePresence>
  );
}

/** Recién publicada: un momento que se ve una sola vez. El icono llega con un pequeño rebote y el texto detrás. */
function Celebracion() {
  return (
    <m.div
      role="status"
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: CURVA_SALIDA }}
      className="flex items-start gap-3.5 rounded-[var(--radius-tarjeta)] bg-exito/[0.08] p-4 ring-1 ring-exito/25"
    >
      <m.span
        initial={{ scale: 0.6, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", duration: 0.6, bounce: 0.35, delay: 0.1 }}
        className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-exito/15 text-exito"
      >
        <PartyPopper aria-hidden className="size-5" />
      </m.span>
      <span className="min-w-0">
        <span className="titulo-display block text-2xl leading-none">¡Tu página ya está en línea!</span>
        <span className="mt-0.5 block text-sm text-grafito">Compártela donde estén tus futuros alumnos: tu bio, tus estados y tus grupos.</span>
      </span>
    </m.div>
  );
}

/** El enlace publicado es el guardado, no el que se está escribiendo (aún no existe). */
function guardadoSlug(guardado: string, actual: string) {
  try {
    return (JSON.parse(guardado) as { slug?: string }).slug || actual;
  } catch {
    return actual;
  }
}

/**
 * Los pasos, arriba: dónde estás, qué está completo y salto directo a cualquiera. En el celular se
 * desplazan de lado dentro de su propia franja (sin ensanchar la página).
 * `relative` en la lista: los textos `sr-only` (absolutos) quedan dentro de ella y no ensanchan la página.
 */
function Pasos({ actual, b, irA }: { actual: Paso; b: Borrador; irA: (p: Paso) => void }) {
  const indice = PASOS.findIndex((p) => p.id === actual);
  const lista = useRef<HTMLOListElement>(null);
  // En el celular la fila se desplaza de lado: el paso actual siempre queda a la vista.
  useEffect(() => {
    const ol = lista.current;
    const boton = ol?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!ol || !boton || ol.scrollWidth <= ol.clientWidth) return;
    ol.scrollTo({ left: boton.offsetLeft - (ol.clientWidth - boton.offsetWidth) / 2, behavior: "smooth" });
  }, [actual]);
  return (
    <nav aria-label="Pasos de tu página" className="mb-5">
      <div aria-hidden className="mb-3 h-1 overflow-hidden rounded-[var(--radius-control)] bg-hueso">
        {/* La barra crece con transform (no con el ancho): no recalcula el diseño de la página en cada fotograma. */}
        <div
          className="h-full origin-left rounded-[var(--radius-control)] bg-acento transition-transform duration-500 ease-movimiento"
          style={{ transform: `scaleX(${(indice + 1) / PASOS.length})` }}
        />
      </div>
      <ol ref={lista} className="relative -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {PASOS.map((p, i) => {
          const completo = pasoCompleto(b, p.id);
          const esActual = p.id === actual;
          return (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                onClick={() => irA(p.id)}
                aria-current={esActual ? "step" : undefined}
                className={`relative inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] pr-3.5 pl-1.5 text-sm transition-[color,transform] duration-200 ease-salida active:scale-[0.97] ${
                  esActual ? "text-sobre-tinta" : "text-grafito hover:bg-hueso hover:text-tinta"
                }`}
              >
                {/* Una sola pastilla que viaja al paso elegido: se ve de dónde vienes y adónde vas. */}
                {esActual && (
                  <m.span
                    layoutId="paso-actual"
                    aria-hidden
                    className="absolute inset-0 rounded-[var(--radius-control)] bg-tinta"
                    transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                  />
                )}
                <span
                  aria-hidden
                  className={`relative grid size-6 place-items-center rounded-[var(--radius-control)] text-xs tabular-nums transition-colors duration-200 ${
                    esActual ? "bg-sobre-tinta/15" : completo ? "bg-exito/15 text-exito" : "bg-hueso"
                  }`}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <m.span
                      key={completo && !esActual ? "hecho" : "numero"}
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      transition={{ duration: 0.18, ease: CURVA_SALIDA }}
                      className="grid place-items-center"
                    >
                      {completo && !esActual ? <Check className="size-3.5" /> : i + 1}
                    </m.span>
                  </AnimatePresence>
                </span>
                <span className="relative">{p.corto}</span>
                {completo && <span className="sr-only"> (completo)</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** El formulario en la vista previa: se ve igual pero no envía nada. */
function FormularioDeMuestra() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="grid grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-1">
        <span className={`${claseSegmento(true)} inline-flex items-center justify-center`}>Quiero entrenar</span>
        <span className={`${claseSegmento(false)} inline-flex items-center justify-center`}>Tengo una pregunta</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {["Nombre", "Apellidos", "Correo", "Teléfono o WhatsApp"].map((e) => (
          <div key={e}>
            <p className="mb-1.5 text-sm font-medium">{e}</p>
            <div className={claseControl} />
          </div>
        ))}
      </div>
      <div className="h-11 rounded-[var(--radius-control)] bg-acento" />
    </div>
  );
}
