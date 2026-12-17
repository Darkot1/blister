import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Marca } from "@/components/comunes/marca";
import { EnlaceBoton } from "@/components/ui/boton";
import { Revela } from "@/components/ui/revela";
import { PlanillaEjemplo } from "@/components/comunes/planilla-ejemplo";
import { AvisoCookies } from "@/components/comunes/aviso-cookies";
import { EnlacesLegales } from "@/components/comunes/enlaces-legales";
import { DESCRIPCION_SITIO, NOMBRE_SITIO, URL_SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  title: { absolute: "Blister Fitness · Software para entrenadores personales" },
  description: DESCRIPCION_SITIO,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Blister Fitness · Tu día de entrenador, en una sola página",
    description: "Agenda, alumnos, rutinas y progreso para entrenadores personales.",
    url: "/",
    siteName: NOMBRE_SITIO,
    type: "website",
    locale: "es_CO",
  },
};

/** Datos estructurados para Google (schema.org). */
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${URL_SITIO}/#sitio`, url: URL_SITIO, name: NOMBRE_SITIO, inLanguage: "es-CO" },
    {
      "@type": "SoftwareApplication",
      name: NOMBRE_SITIO,
      url: URL_SITIO,
      description: DESCRIPCION_SITIO,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS",
      inLanguage: "es",
      offers: { "@type": "Offer", price: "0", priceCurrency: "COP" },
    },
  ],
};

// Datos de ejemplo para las vistas del producto (no son de nadie).
const FUNCIONES = [
  { titulo: "Rutinas por músculo", texto: "Toca los músculos en el mapa y te sugerimos los ejercicios. Cada alumno recibe su copia del plan." },
  { titulo: "Progreso que se entiende", texto: "Peso, medidas, constancia y 1RM estimado. Y quién lleva un mes sin medirse." },
  { titulo: "Agenda con recordatorios", texto: "Cada cita sabe qué día del plan toca y llega a tu Google Calendar." },
  { titulo: "Tu página para conseguir alumnos", texto: "Un enlace para Instagram y WhatsApp. Las solicitudes llegan a tu panel." },
];
const AGENDA = [
  { hora: "6:00", alumno: "Laura Gómez", que: "Pierna · Fuerza base", estado: "hecha" },
  { hora: "7:30", alumno: "Andrés Restrepo", que: "Empuje · Hipertrofia", estado: "ahora" },
  { hora: "17:00", alumno: "Camila Ríos", que: "Evaluación inicial", estado: "luego" },
];

/** Retraso de entrada de una pieza del hero (CSS `.entra`, una sola vez al cargar). */
const entra = (ms: number, y?: number) =>
  ({ "--entra-retraso": `${ms}ms`, ...(y !== undefined && { "--entra-y": `${y}px` }) }) as React.CSSProperties;

/** Enlace de texto del encabezado: el subrayado se dibuja de izquierda a derecha al pasar. */
const ENLACE_NAV =
  "relative hidden h-10 items-center px-3 text-[0.9375rem] text-grafito transition-colors hover:text-tinta md:inline-flex " +
  "after:absolute after:inset-x-3 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-tinta after:transition-transform after:duration-200 after:ease-salida hover:after:scale-x-100";

export default function Portada() {
  return (
    <div className="min-h-dvh bg-fondo">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <main id="contenido">
        {/* Hero: siempre en hierro, aunque el visitante use el tema claro. El cartel a la izquierda, el producto a la derecha. */}
        <section aria-labelledby="titulo-portada" className="tema-oscuro relative isolate overflow-hidden bg-fondo">
          <header className="relative z-20 border-b border-linea">
            <div className="mx-auto flex h-18 max-w-[75rem] items-center justify-between gap-4 px-4 sm:px-6">
              <Link href="/" className="rounded-[var(--radius-control)]" aria-label="Blister Fitness, inicio">
                <Marca />
              </Link>
              <nav aria-label="Portada" className="flex items-center gap-1 sm:gap-2">
                <a href="#funciones" className={ENLACE_NAV}>Funciones</a>
                <EnlaceBoton href="/ingresar" variante="secundario" className="ml-1">
                  Ingresar
                </EnlaceBoton>
                {/* En un envoltorio: `hidden` en el propio botón pierde contra su `inline-flex`. */}
                <span className="hidden sm:contents">
                  <EnlaceBoton href="/registro">Crear cuenta</EnlaceBoton>
                </span>
              </nav>
            </div>
          </header>

          <div className="mx-auto max-w-[75rem] px-4 pt-12 pb-20 sm:px-6 lg:pt-20 lg:pb-28">
            <p className="entra etiqueta inline-flex items-center gap-2 text-grafito" style={entra(0, 6)}>
              <span aria-hidden className="size-1.5 bg-acento" />
              Software para entrenadores personales
            </p>
            {/* Cartel a todo el ancho: sube línea a línea desde su máscara; al final la cinta se pega detrás de "página". */}
            <h1 id="titulo-portada" className="titulo-cartel mt-6 text-[clamp(2.75rem,8vw,6.5rem)] text-tinta">
              <span className="entra-linea">
                <span style={entra(60)}>Tu día de entrenador,</span>
              </span>
              <span className="entra-linea">
                <span style={entra(140)}>
                  en una sola <span className="cinta" style={{ "--cinta-retraso": "560ms" } as React.CSSProperties}>página</span>.
                </span>
              </span>
            </h1>

            <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div className="min-w-0 lg:pt-2">
              <p className="entra max-w-[30rem] text-lg leading-[1.5] text-grafito" style={entra(320)}>
                Agenda, alumnos, rutinas y progreso, listos entre sesión y sesión. Empezar es gratis.
              </p>
              <div className="entra mt-8 flex flex-wrap gap-3" style={entra(400)}>
                <EnlaceBoton href="/registro" className="group h-12 px-6 text-base">
                  Crear cuenta gratis
                  <ArrowRight aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:translate-x-0.5" />
                </EnlaceBoton>
                <EnlaceBoton href="/ingresar" variante="secundario" className="h-12 px-6 text-base">
                  Ya tengo cuenta
                </EnlaceBoton>
              </div>
            </div>

            {/* La agenda de hoy, tal como se ve en el panel. */}
            <div className="entra min-w-0" style={entra(460, 24)}>
              <div aria-label="Ejemplo de la agenda de hoy en el panel" role="img" className="overflow-hidden rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea">
                <div className="flex items-center justify-between gap-3 border-b border-linea px-5 py-3.5">
                  <p className="etiqueta">Agenda · jueves 15 oct</p>
                  <p className="etiqueta">3 citas</p>
                </div>
                <ol>
                  {AGENDA.map((c) => (
                    <li
                      key={c.hora}
                      className={`grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-linea px-5 py-4 last:border-b-0 ${c.estado === "ahora" ? "muesca bg-hueso/70" : ""}`}
                    >
                      <span className={`cifra text-sm ${c.estado === "hecha" ? "text-tenue line-through decoration-linea-fuerte" : "text-tinta"}`}>{c.hora}</span>
                      <span className="min-w-0">
                        <span className={`block truncate font-medium ${c.estado === "hecha" ? "text-tenue" : "text-tinta"}`}>{c.alumno}</span>
                        <span className="block truncate text-sm text-tenue">{c.que}</span>
                      </span>
                      {c.estado === "ahora" ? (
                        <span className="rounded-[var(--radius-chip)] bg-acento px-2 py-1 font-mono text-[0.625rem] font-semibold tracking-[0.06em] text-sobre-acento uppercase">Ahora</span>
                      ) : c.estado === "hecha" ? (
                        <Check aria-hidden className="size-4 text-tenue" />
                      ) : (
                        <span />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            </div>
          </div>
        </section>

        {/*
          El momento de la página: la planilla de una serie se va tachando al llegar a la pantalla
          (filas en ola, cada ✓ cae detrás de su fila y la barra de volumen se dibuja al final).
        */}
        <section id="sesion" aria-labelledby="titulo-sesion" className="scroll-mt-4 border-y border-linea">
          <div className="mx-auto grid max-w-[75rem] gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center lg:gap-16 lg:py-32">
            <div className="min-w-0">
              <p className="etiqueta">La sesión, en el celular</p>
              <h2 id="titulo-sesion" className="titulo-display mt-4 text-[clamp(2.5rem,6vw,4.25rem)] leading-[0.92]">
                Cada serie con un toque, viendo lo que hizo la última vez.
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-[1.5] text-grafito">
                Se guarda sola, compara con la sesión anterior y, al terminar, la cita queda completada y el progreso se actualiza.
              </p>
            </div>
            <Revela className="min-w-0">
              <PlanillaEjemplo entrada="revela" />
            </Revela>
          </div>
        </section>

        {/* Funciones: cuatro celdas de planilla, solo texto. El producto ya se vio arriba. */}
        <section id="funciones" aria-labelledby="titulo-funciones" className="scroll-mt-4">
          <div className="mx-auto max-w-[75rem] px-4 py-24 sm:px-6 lg:py-32">
            <h2 id="titulo-funciones" className="titulo-display max-w-2xl text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.95]">
              Lo que necesitas entre una sesión y la siguiente.
            </h2>
            <ol className="mt-14 grid border-t border-linea sm:grid-cols-2">
              {FUNCIONES.map((f, i) => (
                <li key={f.titulo} className="border-b border-linea py-8 sm:odd:pr-10 sm:even:border-l sm:even:pl-10">
                  <span className="cifra text-sm text-tenue">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="titulo-display mt-3 text-[1.75rem] leading-none">{f.titulo}</h3>
                  <p className="mt-3 max-w-md text-grafito">{f.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Cierre: tranquilo, en hierro; el naranja queda solo en el botón. */}
        <section aria-labelledby="titulo-empezar" className="border-t border-linea bg-superficie">
          <div className="mx-auto flex max-w-[75rem] flex-col gap-8 px-4 py-20 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:py-24">
            <div>
              <h2 id="titulo-empezar" className="titulo-display max-w-2xl text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.95]">
                Empieza con tus alumnos de hoy.
              </h2>
              <p className="mt-4 max-w-md text-grafito">Crear la cuenta toma un minuto. Puedes entrar con tu cuenta de Google.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <EnlaceBoton href="/registro" className="group h-12 px-6 text-base">
                Crear cuenta gratis
                <ArrowRight aria-hidden className="size-4 transition-transform duration-200 ease-salida group-hover:translate-x-0.5" />
              </EnlaceBoton>
              <EnlaceBoton href="/ingresar" variante="secundario" className="h-12 px-6 text-base">
                Ingresar
              </EnlaceBoton>
            </div>
          </div>
        </section>
      </main>

      <footer className="tema-oscuro bg-fondo text-grafito">
        <div className="mx-auto flex max-w-[75rem] flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Marca oscuro />
          <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
<a href="#funciones" className="hover:text-tinta">Funciones</a>
            <Link href="/ingresar" className="hover:text-tinta">Ingresar</Link>
            <Link href="/registro" className="hover:text-tinta">Crear cuenta</Link>
          </nav>
        </div>
        <div className="mx-auto flex max-w-[75rem] flex-col gap-3 border-t border-linea px-4 py-5 text-xs text-tenue sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© 2026 Blister Fitness · Los nombres y cifras de las vistas de ejemplo son ficticios.</p>
          <EnlacesLegales />
        </div>
      </footer>
      <AvisoCookies />
    </div>
  );
}
