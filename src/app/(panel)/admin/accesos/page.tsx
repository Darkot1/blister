import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Eye, PauseCircle, PlayCircle, ScrollText } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { EsqueletoLista } from "@/components/ui/esqueleto";
import { POR_PAGINA, Paginacion, conParametros, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Tarjeta, Vacio } from "@/components/ui/tarjeta";
import { fechaHora } from "@/lib/formato";
import { exigirSuperadmin } from "@/lib/sesion";
import { PestanasAdmin } from "../comun";

export const metadata: Metadata = { title: "Bitácora · Administración" };

const ACCION = {
  ver_espacio: { texto: "Consultó", icono: Eye, color: "text-tenue" },
  suspender: { texto: "Suspendió", icono: PauseCircle, color: "text-peligro" },
  reactivar: { texto: "Reactivó", icono: PlayCircle, color: "text-exito" },
} as const;

export default function PaginaAccesos({ searchParams }: PageProps<"/admin/accesos">) {
  return (
    <>
      <Encabezado
        titulo="Bitácora de accesos"
        miga="Plataforma"
        descripcion="Cada vez que un superadministrador abre un espacio o cambia su estado. Solo la ven los superadministradores."
        acciones={<PestanasAdmin activa="accesos" />}
      />
      <Suspense fallback={<EsqueletoLista filas={6} />}>
        <Accesos searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Accesos({ searchParams }: { searchParams: PageProps<"/admin/accesos">["searchParams"] }) {
  const { pagina: paginaParametro } = await searchParams;
  const { supabase } = await exigirSuperadmin();
  // La RPC devuelve como mucho los 500 registros más recientes; se paginan con limit/offset de PostgREST.
  const { filas: accesos, error, total, pagina } = await consultarPagina(
    (desde, hasta) => supabase.rpc("admin_accesos", { p_limite: 500 }, { count: "exact" }).range(desde, hasta),
    paginaPedida(paginaParametro),
  );
  if (error) throw new Error("No se pudo cargar la bitácora.");

  if (accesos.length === 0) {
    return <Vacio icono={<ScrollText className="size-5" />} titulo="Sin registros" texto="Aquí aparecerá cada consulta o cambio de estado de un espacio." />;
  }

  return (
    <Tarjeta className="overflow-hidden">
      <CabeceraTarjeta titulo={`Registros · ${total}${total >= 500 ? " más recientes" : ""}`} />
      <ul className="divide-y divide-linea">
        {accesos.map((a) => {
          const { texto, icono: Icono, color } = ACCION[a.accion];
          return (
            <li key={a.id} className="flex items-start gap-3 px-4 py-3">
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso ${color}`}>
                <Icono className="size-4" />
              </span>
              <div className="min-w-0 flex-1 pt-1 text-sm">
                <p>
                  <span className="font-medium">{a.superadmin ?? "Superadministrador"}</span> {texto.toLowerCase()}{" "}
                  {a.espacio_id ? (
                    <Link href={`/admin/espacios/${a.espacio_id}`} className="font-medium underline decoration-linea underline-offset-2 hover:decoration-tinta">
                      {a.espacio ?? "un espacio"}
                    </Link>
                  ) : (
                    "un espacio eliminado"
                  )}
                </p>
                {a.motivo && (
                  <p className="mt-1.5 border-l-2 border-linea-fuerte pl-2.5 text-grafito">
                    <span className="etiqueta mr-1.5">Motivo</span>
                    {a.motivo}
                  </p>
                )}
              </div>
              <time dateTime={a.creado_en} className="cifra shrink-0 pt-0.5 text-xs text-tenue">{fechaHora(a.creado_en)}</time>
            </li>
          );
        })}
      </ul>
      <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => conParametros("/admin/accesos", { pagina: n })} />
    </Tarjeta>
  );
}
