import { POR_PAGINA, Paginacion } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Lista, Tarjeta } from "@/components/ui/tarjeta";
import { fechaHora } from "@/lib/formato";
import { agregarNota } from "../acciones";
import { FormularioNota } from "./componentes";

type Nota = { id: string; contenido: string; creado_en: string; autor_id: string };

export function NotasAlumno({
  alumnoId,
  notas,
  total: totalNotas,
  pagina: paginaNotas,
  autores,
  href,
}: {
  alumnoId: string;
  notas: Nota[];
  total: number;
  pagina: number;
  autores: Map<string, string>;
  href: (pagina: number) => string;
}) {
  return (
    <Tarjeta className="min-w-0 overflow-hidden">
      <section id="notas" aria-labelledby="titulo-notas" className="scroll-mt-20">
        <CabeceraTarjeta id="titulo-notas" titulo={`Notas${totalNotas ? ` · ${totalNotas}` : ""}`} />
        <div className="border-b border-linea p-4"><FormularioNota accion={agregarNota.bind(null, alumnoId)} /></div>
        {notas.length ? (
          <Lista ordenada>
            {notas.map((n) => (
              <li key={n.id} className="px-4 py-3">
                <p className="text-sm whitespace-pre-line">{n.contenido}</p>
                <p className="mt-1.5 text-xs text-tenue">
                  <span className="cifra">{fechaHora(n.creado_en)}</span>
                  {autores.get(n.autor_id) ? ` · ${autores.get(n.autor_id)}` : ""}
                </p>
              </li>
            ))}
          </Lista>
        ) : (
          <p className="px-4 py-6 text-sm text-tenue">Sin notas todavía. Anota molestias, acuerdos o lo que notes en las sesiones.</p>
        )}
        {totalNotas > POR_PAGINA && (
          <Paginacion pagina={paginaNotas} total={totalNotas} porPagina={POR_PAGINA} href={href} />
        )}
      </section>
    </Tarjeta>
  );
}
