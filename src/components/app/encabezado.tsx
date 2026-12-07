import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Encabezado de pantalla, como la cabecera de una planilla: rótulo (grupo del menú o "volver"), título en el
 * cartel condensado, descripción y acciones, cerrado por una regla. Un solo h1 por página.
 */
export function Encabezado({
  titulo,
  miga,
  descripcion,
  acciones,
  volver,
  figura,
}: {
  titulo: React.ReactNode;
  /** Grupo del menú, como rótulo sobre el título ("Gestión"). */
  miga?: string;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  volver?: { href: string; texto: string };
  /** Avatar u otra imagen a la izquierda del título. */
  figura?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-linea pb-6">
      <div className="min-w-0">
        {volver ? (
          <Link
            href={volver.href}
            className="etiqueta group mb-3 inline-flex max-w-full items-center gap-1.5 rounded-[var(--radius-chip)] transition-colors hover:text-tinta"
          >
            <ArrowLeft aria-hidden className="size-3.5 shrink-0 transition-transform duration-150 ease-salida group-hover:-translate-x-0.5" />
            <span className="truncate">{volver.texto}</span>
          </Link>
        ) : (
          miga && (
            <p className="etiqueta mb-3 inline-flex items-center gap-2">
              {/* Marca cuadrada de acento: el "estás aquí" de la planilla. */}
              <span aria-hidden className="size-1.5 bg-acento" />
              {miga}
            </p>
          )
        )}
        <div className="flex items-center gap-4">
          {figura}
          <div className="min-w-0">
            <h1 className="titulo-display text-[2.25rem] leading-[0.95] sm:text-[2.75rem]">{titulo}</h1>
            {descripcion && <div className="mt-2.5 max-w-2xl text-tenue">{descripcion}</div>}
          </div>
        </div>
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </header>
  );
}
