"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, Trash2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { MenuAcciones, OpcionMenu } from "@/components/ui/menu";
import { Dialogo } from "@/components/ui/dialogo";
import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { Tarjeta, Vacio } from "@/components/ui/tarjeta";
import type { Catalogo, EjercicioCatalogo } from "@/lib/entrenamiento/cargar";
import { ResumenCondiciones } from "@/components/comunes/aviso-condiciones";
import type { CondicionAviso } from "@/lib/condiciones";
import { ETIQUETA_BLOQUE, TIPOS_BLOQUE, letraBloque, musculosSugeridos, type TipoBloque } from "@/lib/entrenamiento/prescripcion";
import type { PlanEntrada } from "@/lib/validaciones/rutina";
import { guardarRutina, type ResultadoRutina } from "../acciones";
import { AsignarRutina, type Asignacion } from "./asignar";
import { ElegirEstructura } from "./ayudas";
import { BarraGuardado } from "./barra-guardado";
import { EditorBloque } from "./bloque";
import { CatalogoEjercicios } from "./catalogo";
import { DatosGenerales } from "./datos-generales";
import { CabeceraDia, MAX_DIAS, PestanasDias } from "./dias";
import { esEscritorio, useAtajoGuardar, useEscritorio, useProtegerSalida } from "./efectos";
import {
  aEntrada,
  bloqueVacio,
  cambiarTipoBloque,
  conClavesNuevas,
  contarEjercicios,
  diaVacio,
  ejercicioNuevo,
  mover,
  ubicarBloque,
  type DiaEstado,
  type EstadoRutina,
} from "./estado";
import { ID_SUGERENCIAS_REPS, SUGERENCIAS_REPS } from "./fila-ejercicio";
import { ICONO_BLOQUE } from "./iconos";
import { useInfoCatalogo } from "./info-catalogo";
import { AvisoDestino, PanelLateral, type Panel } from "./paneles";
import { ResumenRutina } from "./resumen";

type PropsConstructor = Parameters<typeof Constructor>[0];
type Confirmacion = { titulo: string; texto: string; boton: string; alConfirmar: () => void };

const textoQuitar = (n: number) => `Se quitará con sus ${n} ${n === 1 ? "ejercicio" : "ejercicios"}. Si te arrepientes, podrás descartar los cambios sin guardar.`;

/**
 * Con Cache Components, Next no desmonta la página al salir: la esconde (`<Activity>`) y conserva su estado.
 * Aquí eso dejaría un borrador sin guardar al volver, así que el constructor arranca de cero cada vez que se oculta.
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
  asignacion?: Asignacion;
  /** Editar un plan ya asignado: guarda con esta acción, que conserva los ids. */
  plan?: { guardar: (entrada: PlanEntrada) => Promise<ResultadoRutina> };
  /** Condiciones activas del alumno del plan: avisan en los ejercicios que cargan su zona. */
  condiciones?: { alumno: string; alumnoId: string; lista: CondicionAviso[] };
}) {
  const router = useRouter();
  const [estado, setEstado] = useState(inicial);
  const [sucio, setSucio] = useState(false);
  const [diaActual, setDiaActual] = useState(0);
  /** Bloque que recibe los ejercicios; null = según el tipo de cada ejercicio. */
  const [destino, setDestino] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null);
  // Lo último pedido sigue a la vista mientras el diálogo sale animado.
  const [mostrado, setMostrado] = useState(confirmar);
  if (confirmar && confirmar !== mostrado) setMostrado(confirmar);
  const [panel, setPanel] = useState<Panel>("anadir");
  const [catalogoMovil, setCatalogoMovil] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [anuncio, setAnuncio] = useState("");
  const [guardando, iniciar] = useTransition();
  const refBusqueda = useRef<HTMLInputElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  // El catálogo y el resumen se montan una sola vez: en el panel lateral (escritorio) o en el diálogo y la tarjeta (móvil).
  const escritorio = useEscritorio();
  const [salirA, setSalirA] = useProtegerSalida(sucio);
  const { principalesDe, resaltadosDe, infoDe, nivelCatalogo, afectadosEn } = useInfoCatalogo(catalogo, condiciones?.lista);

  const dia = estado.dias[Math.min(diaActual, estado.dias.length - 1)];
  const esPlan = Boolean(plan);

  const enDia = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const b of dia.bloques) for (const e of b.ejercicios) cuenta.set(e.ejercicio_id, (cuenta.get(e.ejercicio_id) ?? 0) + 1);
    return cuenta;
  }, [dia]);

  /** Aplica un cambio sobre una copia del estado. */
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
  const cambiarDia = (receta: (d: DiaEstado) => void) => cambiar((b) => receta(b.dias[Math.min(diaActual, b.dias.length - 1)]));

  const irADia = (indice: number) => {
    setDiaActual(indice);
    setDestino(null);
  };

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
  useAtajoGuardar(guardar);

  const anadirEjercicio = (ejercicio: EjercicioCatalogo) => {
    const nuevo = ejercicioNuevo(ejercicio, estado.tipo_objetivo);
    const colocar = (d: DiaEstado) => {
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
    cambiarDia((d) => void d.bloques.push(bloque));
    abrirCatalogo(bloque.clave);
  };

  const anadirDia = () => {
    if (estado.dias.length >= MAX_DIAS) return;
    cambiar((b) => void b.dias.push(diaVacio(b.dias.length + 1)));
    irADia(estado.dias.length);
  };

  const duplicarDia = () => {
    if (estado.dias.length >= MAX_DIAS) return;
    cambiar((b) => {
      const copia = conClavesNuevas(b.dias[diaActual]);
      copia.nombre = `${copia.nombre} (copia)`.slice(0, 60);
      b.dias.splice(diaActual + 1, 0, copia);
    });
    irADia(diaActual + 1);
  };

  const quitarDia = () => {
    const quitar = () => {
      cambiar((b) => {
        b.dias.splice(diaActual, 1);
        if (!b.dias.length) b.dias.push(diaVacio(1));
      });
      irADia(Math.max(0, diaActual - 1));
    };
    const n = contarEjercicios(dia);
    if (!n) return quitar();
    setConfirmar({ titulo: `¿Quitar «${dia.nombre}»?`, texto: textoQuitar(n), boton: "Quitar día", alConfirmar: quitar });
  };

  const moverDia = (direccion: -1 | 1) => {
    cambiar((b) => mover(b.dias, diaActual, diaActual + direccion));
    setDiaActual(diaActual + direccion);
  };

  const quitarBloque = (i: number) => {
    const bloque = dia.bloques[i];
    const quitar = () => {
      cambiarDia((d) => void d.bloques.splice(i, 1));
      if (destino === bloque.clave) setDestino(null);
    };
    const n = bloque.ejercicios.length;
    if (!n) return quitar();
    setConfirmar({ titulo: `¿Quitar el bloque ${letraBloque(i)}?`, texto: textoQuitar(n), boton: "Quitar bloque", alConfirmar: quitar });
  };

  const indiceDestino = destino ? dia.bloques.findIndex((b) => b.clave === destino) : -1;

  const catalogoUI = (
    <CatalogoEjercicios
      catalogo={catalogo}
      principalesDe={principalesDe}
      resaltadosDe={resaltadosDe}
      avisoDe={nivelCatalogo}
      sugerencia={dia.nombre.trim() ? { dia: dia.nombre.trim(), musculos: musculosSugeridos(dia.nombre) } : null}
      enDia={enDia}
      destino={indiceDestino >= 0 ? <AvisoDestino indice={indiceDestino} nombre={dia.bloques[indiceDestino].nombre} alSoltar={() => setDestino(null)} /> : null}
      alAnadir={anadirEjercicio}
      refBusqueda={refBusqueda}
    />
  );
  const resumenUI = <ResumenRutina dias={estado.dias} diaActual={diaActual} catalogo={catalogo} />;

  const totalEjercicios = estado.dias.reduce((t, d) => t + contarEjercicios(d), 0);
  const enBlanco = !id && totalEjercicios === 0 && estado.dias.length === 1 && dia.bloques.length === 0;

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
          <DatosGenerales estado={estado} esPlan={esPlan} nueva={!id} refNombre={refNombre} alCambiar={(campo, valor) => cambiar((b) => void (b[campo] = valor))} />

          {enBlanco && (
            <ElegirEstructura
              alElegir={(nombres) => {
                cambiar((b) => void (b.dias = nombres.map((nombre, i) => ({ ...diaVacio(i + 1), nombre }))));
                irADia(0);
              }}
            />
          )}

          {condiciones && <ResumenCondiciones alumno={condiciones.alumno} condiciones={condiciones.lista} href={`/alumnos/${condiciones.alumnoId}#condiciones`} />}

          <PestanasDias dias={estado.dias} actual={diaActual} esPlan={esPlan} alElegir={irADia} alAnadir={anadirDia} />

          <section aria-labelledby="titulo-dia" className="space-y-4">
            <CabeceraDia
              dia={dia}
              indice={diaActual}
              total={estado.dias.length}
              alRenombrar={(nombre) => cambiarDia((d) => void (d.nombre = nombre))}
              alDuplicar={duplicarDia}
              alMover={moverDia}
              alQuitar={quitarDia}
            />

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
                  alCambiarTipo={(tipo) => cambiarDia((d) => cambiarTipoBloque(d.bloques[i], tipo))}
                  alMover={(dir) => cambiarDia((d) => mover(d.bloques, i, i + dir))}
                  alQuitar={() => quitarBloque(i)}
                  alCambiarEjercicio={(j, campo, valor) =>
                    cambiarDia((d) => {
                      const e = d.bloques[i].ejercicios[j];
                      if (campo === "unidad_peso") e.unidad_peso = valor === "lb" ? "lb" : "kg";
                      else e[campo] = valor;
                    })
                  }
                  alMoverEjercicio={(desde, hasta) => cambiarDia((d) => mover(d.bloques[i].ejercicios, desde, hasta))}
                  alDuplicarEjercicio={(j) => cambiarDia((d) => void d.bloques[i].ejercicios.splice(j + 1, 0, conClavesNuevas(d.bloques[i].ejercicios[j])))}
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

          {!escritorio && (
            <Tarjeta>
              <details>
                <summary className="etiqueta flex min-h-12 cursor-pointer items-center px-4">Resumen y músculos trabajados</summary>
                <div className="border-t border-linea">{resumenUI}</div>
              </details>
            </Tarjeta>
          )}

          <BarraGuardado
            error={error}
            guardando={guardando}
            sucio={sucio}
            guardado={guardado}
            existe={Boolean(id)}
            esPlan={esPlan}
            dias={estado.dias.length}
            ejercicios={totalEjercicios}
            asignar={asignacion && <AsignarRutina {...asignacion} afectadosPara={(lista) => afectadosEn(estado.dias, lista)} deshabilitado={sucio || !id} />}
            alGuardar={guardar}
          />
        </div>

        <PanelLateral panel={panel} alCambiar={setPanel}>
          {escritorio && (panel === "anadir" ? catalogoUI : resumenUI)}
        </PanelLateral>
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
        textoConfirmar={
          <>
            <Trash2 aria-hidden className="size-4" /> {mostrado?.boton}
          </>
        }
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
          const ruta = salirA;
          setSucio(false);
          setSalirA(null);
          if (ruta) router.push(ruta);
        }}
      >
        <p>Tienes cambios en {plan ? "este plan" : "esta rutina"} que no se han guardado. Si sales, se pierden.</p>
      </DialogoConfirmar>
    </>
  );
}
