"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LoaderCircle, Rocket, Trash2 } from "lucide-react";
import { AnimatePresence, LazyMotion, domMax, m } from "motion/react";
import { VistaPaginaPublica } from "@/components/pagina-publica/vista";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { Tarjeta } from "@/components/ui/tarjeta";
import { nombrePublico, urlFoto } from "@/lib/pagina-publica/contenido";
import type { PaginaPublica } from "@/lib/supabase/tipos-bd";
import { eliminarPagina, enlaceSubidaPortada, guardarPagina, type EstadoPagina } from "../acciones";
import { AjustarFoto } from "@/components/comunes/ajustar-foto";
import { PASOS, aEntrada, aPagina, desdeInicial, esPaso, guardadoSlug, paginaVacia, pasoCompleto, pasoDeError, serializar, type Borrador, type Inicial, type Paso } from "./modelo";
import type { PropsPaso } from "./pasos/comun";
import { PasoConfianza } from "./pasos/confianza";
import { PasoContacto } from "./pasos/contacto";
import { PasoDiseno } from "./pasos/diseno";
import { PasoOferta } from "./pasos/oferta";
import { PasoPortada } from "./pasos/portada";
import { PasoPublicar } from "./pasos/publicar";
import { Celebracion, TextoCambiante, variantesPaso } from "./animaciones";
import { BarraCambios } from "./barra-cambios";
import { Pasos } from "./indicador-pasos";
import { FormularioDeMuestra, VistaPrevia } from "./vista-previa";

const sinSuscripcion = () => () => {};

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
  const [direccion, setDireccion] = useState(1);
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

        <VistaPrevia paso={paso} oculta={pestana === "editar"} enlace={enlace}>
          <VistaPaginaPublica datos={aPagina(b, entrenadores)} formulario={<FormularioDeMuestra />} />
        </VistaPrevia>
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

      <BarraCambios
        visible={publicada && (sinGuardar || confirmado)}
        sinGuardar={sinGuardar}
        guardando={guardando}
        deshabilitado={!sinGuardar || guardando || subiendo}
        alGuardar={() => guardar()}
      />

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
              const vacia = paginaVacia(inicial, b.slug);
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
