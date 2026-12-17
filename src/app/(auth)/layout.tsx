import { Marca } from "@/components/comunes/marca";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { AvisoCookies } from "@/components/comunes/aviso-cookies";
import { EnlacesLegales } from "@/components/comunes/enlaces-legales";
import { PlanillaEjemplo } from "@/components/comunes/planilla-ejemplo";

/**
 * Ingreso, registro y contraseñas: el formulario a la derecha y, en escritorio, un panel de hierro con lo que
 * se hace en la app (la planilla de una serie, que se va tachando al cargar) y la promesa en el cartel.
 */
export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:p-3">
      <aside className="tema-oscuro relative isolate hidden flex-col justify-between gap-10 overflow-hidden rounded-[var(--radius-elevada)] bg-fondo p-10 ring-1 ring-linea lg:flex xl:p-12">
        <Marca oscuro />

        <div className="mx-auto w-full max-w-sm">
          <PlanillaEjemplo entrada="carga" base={250} />
        </div>

        <div>
          <p className="titulo-cartel max-w-lg text-[clamp(3rem,4.6vw,4.5rem)] text-tinta">
            Cada serie de cada alumno, <span className="cinta" style={{ "--cinta-retraso": "500ms" } as React.CSSProperties}>anotada</span>.
          </p>
          <p className="mt-5 max-w-sm text-grafito">Alumnos, agenda, rutinas y progreso en un solo lugar, listos entre sesión y sesión.</p>
        </div>
      </aside>

      <main id="contenido" className="flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[24rem]">
          <div className="mb-10 flex items-center justify-between gap-3 lg:justify-end">
            <Marca className="lg:hidden" />
            <SelectorTema className="size-9 hover:bg-hueso" />
          </div>
          {children}
          <EnlacesLegales className="mt-10 justify-center text-xs text-tenue" />
        </div>
      </main>
      <AvisoCookies />
    </div>
  );
}
