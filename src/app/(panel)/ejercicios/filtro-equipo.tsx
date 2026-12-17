import Link from "next/link";
import { Check } from "lucide-react";

const claseChip = (activo: boolean) =>
  `tactil inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border px-2.5 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
    activo
      ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
      : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
  }`;

/**
 * "Tengo: mancuernas, banda…": chips-enlace de selección múltiple más atajos. Cada número es
 * cuántos ejercicios con ese material se pueden hacer si se suma a lo elegido.
 */
export function FiltroEquipo({
  materiales,
  seleccion,
  cuenta,
  atajos,
  hrefTodo,
  href,
}: {
  materiales: { slug: string; nombre: string }[];
  seleccion: string[];
  cuenta: Map<string, number>;
  atajos: { clave: string; etiqueta: string; href: string; activo: boolean }[];
  hrefTodo: string;
  href: (slug: string) => string;
}) {
  const elegidos = new Set(seleccion);
  return (
    <nav aria-label="Filtrar por material disponible" className="mb-5 flex flex-wrap items-center gap-1.5">
      <span className="etiqueta mr-1">Material</span>
      <Link href={hrefTodo} scroll={false} aria-current={!seleccion.length ? "true" : undefined} className={claseChip(!seleccion.length)}>
        Cualquiera
      </Link>
      {atajos.map((a) => (
        <Link key={a.clave} href={a.href} scroll={false} aria-current={a.activo ? "true" : undefined} className={claseChip(a.activo)}>
          {a.etiqueta}
        </Link>
      ))}
      <span aria-hidden className="mx-1.5 hidden h-6 w-px bg-linea sm:block" />
      {materiales.map(({ slug, nombre }) => {
        const activo = elegidos.has(slug);
        return (
          <Link
            key={slug}
            href={href(slug)}
            scroll={false}
            aria-current={activo ? "true" : undefined}
            className={claseChip(activo)}
          >
            {activo && <Check aria-hidden className="size-3.5" />}
            {nombre}
            <span className={`cifra text-[0.6875rem] ${activo ? "opacity-60" : "text-tenue"}`}>{cuenta.get(slug) ?? 0}</span>
          </Link>
        );
      })}
      {seleccion.length > 0 && (
        <p className="basis-full pt-0.5 text-xs text-tenue">El peso corporal siempre cuenta: solo se muestran ejercicios que puedes hacer con lo elegido.</p>
      )}
    </nav>
  );
}
