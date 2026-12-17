import Link from "next/link";
import { Marca } from "@/components/comunes/marca";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { EnlacesLegales } from "@/components/comunes/enlaces-legales";
import { AvisoCookies } from "@/components/comunes/aviso-cookies";
import { TEXTOS_LEGALES_BORRADOR, VERSION_LEGAL, VIGENCIA_LEGAL } from "@/lib/sitio";

/** Textos legales: una columna de lectura cómoda, sin la navegación de la app. */
export default function LayoutLegal({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-fondo">
      <header className="mx-auto flex h-20 max-w-[48rem] items-center justify-between gap-4 border-b border-linea px-4 sm:px-6">
        <Link href="/" className="rounded-[var(--radius-control)]" aria-label="Blister Fitness, inicio">
          <Marca />
        </Link>
        <SelectorTema className="size-9 hover:bg-hueso" />
      </header>
      <main
        id="contenido"
        className={[
          "mx-auto max-w-[48rem] px-4 pt-12 pb-20 leading-relaxed text-grafito sm:px-6",
          "[&_h1]:text-[2.75rem] [&_h1]:leading-[0.95] [&_h1]:text-tinta sm:[&_h1]:text-[3.5rem]",
          // Secciones con regla arriba, como los apartados de una planilla.
          "[&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:border-t [&_h2]:border-linea [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-[1.75rem] [&_h2]:leading-none [&_h2]:font-extrabold [&_h2]:text-tinta",
          "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-tinta",
          "[&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5",
          "[&_a]:font-medium [&_a]:text-tinta [&_a]:underline [&_a]:decoration-acento [&_a]:decoration-2 [&_a]:underline-offset-3 hover:[&_a]:decoration-tinta",
          "[&_strong]:font-semibold [&_strong]:text-tinta",
          "[&_table]:mt-4 [&_table]:w-full [&_table]:text-left [&_table]:text-sm",
          "[&_th]:border-b [&_th]:border-linea-fuerte [&_th]:py-2 [&_th]:pr-3 [&_th]:font-mono [&_th]:text-[0.6875rem] [&_th]:font-medium [&_th]:tracking-[0.06em] [&_th]:text-tenue [&_th]:uppercase",
          "[&_td]:border-b [&_td]:border-linea [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top",
        ].join(" ")}
      >
        {TEXTOS_LEGALES_BORRADOR && (
          <p role="note" className="!mt-0 mb-8 border-l-2 border-acento pl-3 text-sm text-tenue">
            Borrador en revisión legal: este texto puede cambiar antes de su versión final.
          </p>
        )}
        {children}
        <p className="etiqueta !mt-12">
          Versión {VERSION_LEGAL} · vigente desde el {VIGENCIA_LEGAL}
        </p>
      </main>
      <footer className="border-t border-linea">
        <div className="mx-auto flex max-w-[48rem] flex-col gap-3 px-4 py-8 text-sm text-tenue sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© 2026 Blister Fitness</span>
          <EnlacesLegales />
        </div>
      </footer>
      <AvisoCookies />
    </div>
  );
}
