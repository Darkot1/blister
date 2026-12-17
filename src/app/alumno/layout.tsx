import type { Metadata } from "next";
import Link from "next/link";
import { Marca } from "@/components/comunes/marca";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { EnlacesLegales } from "@/components/comunes/enlaces-legales";

// Todo lo del alumno es personal: no se indexa ni se manda a otros sitios.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Vista del alumno: una sola columna, pensada para el celular. */
export default function LayoutAlumno({ children }: { children: React.ReactNode }) {
  return (
    <main id="contenido" className="min-h-dvh px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link href="/" aria-label="Blister Fitness, ir al inicio" className="rounded-[var(--radius-control)]">
            <Marca />
          </Link>
          <SelectorTema className="size-9 hover:bg-hueso" />
        </div>
        {children}
        <EnlacesLegales className="mt-10 justify-center text-xs text-tenue" />
      </div>
    </main>
  );
}
