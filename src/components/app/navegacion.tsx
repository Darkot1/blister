"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { Menu } from "lucide-react";
import { m } from "motion/react";
import { Dialogo } from "@/components/ui/dialogo";
import { PULSO, RITMO_PULSO, useBucle } from "@/components/ui/movimiento";
import { Marca } from "./marca";
import { BotonPlegarMenu } from "./menu-plegable";
import { ADMIN, AJUSTES, GRUPOS, PRINCIPALES, SECCIONES, esActiva, type Seccion } from "./secciones";

/** La ruta actual solo se conoce en tiempo de ejecución: mientras llega, nada se muestra resaltado. */
function ConRuta({ children }: { children: (ruta: string) => React.ReactNode }) {
  return (
    <Suspense fallback={children("")}>
      <RutaActual>{children}</RutaActual>
    </Suspense>
  );
}

function RutaActual({ children }: { children: (ruta: string) => React.ReactNode }) {
  return children(usePathname());
}

/** Mientras carga la sección elegida: un punto que late, siempre presente para no mover el texto. */
function Cargando({ className = "" }: { className?: string }) {
  return <PuntoPendiente className={`${className} ml-auto shrink-0`} />;
}

/** Punto de acento: invisible en reposo, late mientras el enlace que lo contiene navega. */
function PuntoPendiente({ className }: { className: string }) {
  const { pending } = useLinkStatus();
  const bucle = useBucle();
  return (
    <m.span
      aria-hidden
      initial={false}
      animate={pending ? (bucle ? PULSO : { opacity: 1 }) : { opacity: 0 }}
      transition={pending && bucle ? RITMO_PULSO : { duration: 0.15 }}
      className={`${className} size-1.5 rounded-[1px] bg-acento opacity-0`}
    />
  );
}

/** Clases que solo aplican en la barra lateral plegada (el cajón del móvil no se pliega). */
const PLEGADO = {
  enlace: "in-data-[menu=plegado]:justify-center in-data-[menu=plegado]:px-0",
  oculto: "in-data-[menu=plegado]:hidden",
  soloLector: "in-data-[menu=plegado]:sr-only",
};

function Enlace({ s, ruta, plegable = false }: { s: Seccion; ruta: string; plegable?: boolean }) {
  const activa = esActiva(ruta, s.href);
  const Icono = s.icono;
  return (
    <Link
      href={s.href}
      aria-current={activa ? "page" : undefined}
      title={plegable ? s.texto : undefined}
      // Activa: placa hueso con la muesca naranja al borde (no un fondo de color): se ve también plegada.
      className={`group flex h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-3 text-sm transition-[color,background-color,transform] duration-150 ease-salida active:scale-[0.98] ${plegable ? PLEGADO.enlace : ""} ${
        activa ? "muesca bg-hueso font-semibold text-tinta" : "text-grafito hover:bg-hueso/50 hover:text-tinta"
      }`}
    >
      <Icono aria-hidden className={`size-[17px] shrink-0 ${activa ? "text-tinta" : "text-tenue group-hover:text-tinta"}`} />
      <span className={plegable ? PLEGADO.soloLector : ""}>{s.texto}</span>
      {s.pronto && <span className={`rounded-[var(--radius-chip)] bg-hueso px-1.5 py-px font-mono text-[0.6rem] font-medium tracking-[0.06em] text-tenue uppercase ${plegable ? PLEGADO.oculto : ""}`}>Pronto</span>}
      <Cargando className={plegable ? PLEGADO.oculto : ""} />
    </Link>
  );
}

/** Enlace de la sección de administración; el servidor decide si se muestra. */
export function EnlaceAdmin() {
  return <ConRuta>{(ruta) => <Enlace s={ADMIN} ruta={ruta} plegable />}</ConRuta>;
}

function MenuSecciones({ ruta, admin, plegable = false }: { ruta: string; admin: React.ReactNode; plegable?: boolean }) {
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-5">
      {GRUPOS.map((g) => (
        <div key={g.titulo}>
          <p className={`etiqueta mb-1.5 px-2.5 ${plegable ? PLEGADO.soloLector : ""}`}>{g.titulo}</p>
          <ul className="space-y-0.5">
            {g.secciones.map((s) => (
              <li key={s.href}><Enlace s={s} ruta={ruta} plegable={plegable} /></li>
            ))}
          </ul>
        </div>
      ))}
      <div className="mt-auto space-y-0.5">
        {admin}
        <Enlace s={AJUSTES} ruta={ruta} plegable={plegable} />
      </div>
    </nav>
  );
}

export function Navegacion({ cuenta, admin }: { cuenta: React.ReactNode; admin: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      {/*
        Escritorio: barra lateral fija. Si la pantalla es baja, solo las secciones se desplazan: la marca arriba y
        la cuenta (perfil y cerrar sesión) abajo quedan siempre a la vista. Plegada, queda en iconos.
      */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden border-r border-linea bg-fondo px-3 py-5 transition-[width] duration-200 lg:flex in-data-[menu=plegado]:w-[4.25rem] in-data-[menu=plegado]:px-2">
        <div className="mb-7 flex items-center justify-between gap-2 in-data-[menu=plegado]:flex-col">
          <Link href="/inicio" className="min-w-0 rounded-[var(--radius-control)] px-1.5 in-data-[menu=plegado]:px-0 in-data-[menu=plegado]:[&_.titulo-display]:hidden" aria-label="Blister Fitness, inicio">
            <Marca />
          </Link>
          <BotonPlegarMenu />
        </div>
        {/* Margen negativo + relleno: la barra de desplazamiento va al borde y no recorta el anillo de foco. */}
        <div className="-mx-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-3 in-data-[menu=plegado]:-mx-2 in-data-[menu=plegado]:px-2">
          <ConRuta>{(ruta) => <MenuSecciones ruta={ruta} admin={admin} plegable />}</ConRuta>
        </div>
        <div className="mt-3 shrink-0 border-t border-linea pt-3">
          {/* Plegada: la foto y, debajo, la cápsula de tema y salida. */}
          <div className="in-data-[menu=plegado]:[&>div]:flex-col in-data-[menu=plegado]:[&>div]:px-0 in-data-[menu=plegado]:[&_.leading-tight]:hidden">
            {cuenta}
          </div>
        </div>
      </aside>

      {/* Móvil: barra superior con la marca y barra inferior con las secciones principales. */}
      <header className="sticky top-0 z-30 flex h-[var(--alto-cabecera)] items-center border-b border-linea bg-fondo/95 px-4 backdrop-blur lg:hidden">
        <Link href="/inicio" className="rounded-[var(--radius-control)]">
          <Marca />
        </Link>
      </header>

      <nav
        aria-label="Secciones principales"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-fondo/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
          <ConRuta>
            {(ruta) =>
              PRINCIPALES.map((href) => {
                const s = SECCIONES.find((x) => x.href === href)!;
                return (
                  <li key={href}>
                    <EnlaceInferior s={s} activa={esActiva(ruta, href)} />
                  </li>
                );
              })
            }
          </ConRuta>
          <ConRuta>
            {(ruta) => {
              // Estás en una sección que vive en "Más" (Rutinas, Ejercicios, Oficina…): se marca para saber dónde estás.
              const enMas = ruta !== "" && !PRINCIPALES.some((href) => esActiva(ruta, href));
              return (
                <li>
                  <button
                    type="button"
                    onClick={() => setAbierto(true)}
                    aria-expanded={abierto}
                    aria-haspopup="dialog"
                    aria-label={enMas ? "Más secciones (estás en una de ellas)" : "Más secciones"}
                    className={`group relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium [-webkit-tap-highlight-color:transparent] ${enMas ? "text-tinta" : "text-tenue"}`}
                  >
                    <Pestana activa={enMas} />
                    <span className="grid h-7 w-12 place-items-center transition-transform duration-150 ease-salida group-active:scale-90">
                      <Menu aria-hidden className="size-5" />
                    </span>
                    Más
                  </button>
                </li>
              );
            }}
          </ConRuta>
        </ul>
      </nav>

      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Menú" lateral>
        {/* Cualquier enlace del cajón lo cierra, también los que llegan del servidor (cuenta, administración). */}
        <div
          className="flex min-h-full flex-col px-3 py-4"
          onClick={(e) => (e.target as HTMLElement).closest("a") && setAbierto(false)}
        >
          <ConRuta>{(ruta) => <MenuSecciones ruta={ruta} admin={admin} />}</ConRuta>
          {/* Pegada abajo: la cuenta se ve aunque la lista de secciones se desplace. */}
          <div className="sticky bottom-0 -mx-3 -mb-4 mt-3 border-t border-linea bg-fondo px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {cuenta}
          </div>
        </div>
      </Dialogo>
    </>
  );
}

/** Pestaña activa de la barra inferior: una barra corta de acento pegada al borde de arriba, como una lengüeta. */
function Pestana({ activa }: { activa: boolean }) {
  return activa ? <span aria-hidden className="absolute top-0 left-1/2 h-[3px] w-8 -translate-x-1/2 rounded-b-[2px] bg-acento" /> : null;
}

/** Pestaña de la barra inferior: lengüeta de acento arriba cuando está activa, icono y el nombre debajo. */
function EnlaceInferior({ s, activa }: { s: Seccion; activa: boolean }) {
  const Icono = s.icono;
  return (
    <Link
      href={s.href}
      aria-current={activa ? "page" : undefined}
      className={`group relative flex h-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium [-webkit-tap-highlight-color:transparent] ${activa ? "text-tinta" : "text-tenue"}`}
    >
      <Pestana activa={activa} />
      <span className="relative grid h-7 w-12 place-items-center transition-transform duration-150 ease-salida group-active:scale-90">
        <Icono aria-hidden className="size-5" />
        <PuntoCargando />
      </span>
      <span className="max-w-full truncate px-1">{s.href === "/entrenamiento" ? "Rutinas" : s.texto}</span>
    </Link>
  );
}

function PuntoCargando() {
  return <PuntoPendiente className="absolute top-0 right-1.5" />;
}
