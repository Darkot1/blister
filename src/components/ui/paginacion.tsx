import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

/** Pie de lista paginada: "21–40 de 82" y enlaces a la página anterior y siguiente. */
export function Paginacion({
  pagina,
  total,
  porPagina,
  href,
}: {
  pagina: number;
  total: number;
  porPagina: number;
  /** URL de una página concreta (conserva los demás filtros). */
  href: (pagina: number) => string;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const desde = total ? (pagina - 1) * porPagina + 1 : 0;
  const hasta = Math.min(total, pagina * porPagina);
  const clase = "inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-linea-fuerte/70 px-3 text-sm font-medium transition-[border-color,transform] duration-150 ease-salida active:scale-[0.97]";
  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-3 border-t border-linea bg-hueso/50 px-4 py-2.5">
      <p className="cifra text-xs text-tenue">
        {desde}–{hasta} de {total}
      </p>
      {paginas > 1 && (
        <div className="flex items-center gap-1.5">
          {pagina > 1 ? (
            <Link href={href(pagina - 1)} scroll={false} className={`${clase} hover:border-tinta/30`} aria-label="Página anterior">
              <ArrowLeft aria-hidden className="size-4" /> <span className="hidden sm:inline">Anterior</span>
            </Link>
          ) : (
            <span aria-hidden className={`${clase} text-tenue/50`}><ArrowLeft className="size-4" /> <span className="hidden sm:inline">Anterior</span></span>
          )}
          <span className="cifra px-1 text-xs text-tenue">{pagina}/{paginas}</span>
          {pagina < paginas ? (
            <Link href={href(pagina + 1)} scroll={false} className={`${clase} hover:border-tinta/30`} aria-label="Página siguiente">
              <span className="hidden sm:inline">Siguiente</span> <ArrowRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className={`${clase} text-tenue/50`}><span className="hidden sm:inline">Siguiente</span> <ArrowRight className="size-4" /></span>
          )}
        </div>
      )}
    </nav>
  );
}

/** Página pedida en la URL, acotada a las que existen. */
export function leerPagina(valor: unknown, total: number, porPagina: number) {
  const n = typeof valor === "string" ? Number.parseInt(valor, 10) : 1;
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  return Number.isFinite(n) ? Math.min(Math.max(1, n), ultima) : 1;
}

/** Une la ruta con los parámetros no vacíos. */
export function conParametros(ruta: string, parametros: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== "" && !(clave === "pagina" && valor === 1)) p.set(clave, String(valor));
  }
  const consulta = p.toString();
  return consulta ? `${ruta}?${consulta}` : ruta;
}

/** Tamaño de página de las listas largas (skill sistema-diseno). */
export const POR_PAGINA = 20;

/** Página pedida en la URL (≥ 1), antes de conocer el total. */
export function paginaPedida(valor: unknown) {
  const n = typeof valor === "string" ? Number.parseInt(valor, 10) : 1;
  return Number.isFinite(n) && n > 1 ? n : 1;
}

/**
 * Pide una página a la base con `.range()` y el total con `count`.
 * Si la página quedó fuera de rango (se archivaron o borraron filas), pide la última.
 */
export async function consultarPagina<T, E>(
  consultar: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: E | null; count: number | null }>,
  pedida: number,
  porPagina = POR_PAGINA,
) {
  const rango = (p: number) => consultar((p - 1) * porPagina, p * porPagina - 1);
  let pagina = pedida;
  let { data, error, count } = await rango(pagina);
  if (pagina > 1 && (error || !data?.length)) {
    // Fuera de rango PostgREST responde vacío o con 416 (PGRST103): la primera da el total.
    pagina = 1;
    ({ data, error, count } = await rango(1));
    if (!error && count && count > porPagina) {
      pagina = Math.ceil(count / porPagina);
      ({ data, error, count } = await rango(pagina));
    }
  }
  return { filas: data ?? [], error, total: count ?? data?.length ?? 0, pagina };
}
