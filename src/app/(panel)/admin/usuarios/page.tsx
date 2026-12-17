import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck, Users } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { FotoPerfil } from "@/components/comunes/foto-perfil";
import { EsqueletoLista } from "@/components/ui/esqueleto";
import { POR_PAGINA, Paginacion, conParametros, leerPagina } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Tarjeta, Vacio } from "@/components/ui/tarjeta";
import { fechaCorta, fechaHora } from "@/lib/formato";
import { exigirSuperadmin } from "@/lib/sesion";
import { Cifra, InsigniaEspacio, PestanasAdmin, ROL } from "../comun";

export const metadata: Metadata = { title: "Usuarios · Administración" };

const PROVEEDOR: Record<string, string> = { email: "Correo", google: "Google" };

type EspacioDeUsuario = { id: string; nombre: string; estado: string; rol: string };

export default function PaginaUsuarios({ searchParams }: PageProps<"/admin/usuarios">) {
  return (
    <>
      <Encabezado
        titulo="Usuarios"
        miga="Plataforma"
        descripcion="Todas las cuentas registradas: cómo ingresan, cuándo y en qué espacio trabajan."
        acciones={<PestanasAdmin activa="usuarios" />}
      />
      <Suspense fallback={<EsqueletoLista filas={6} />}>
        <ListaUsuarios searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ListaUsuarios({ searchParams }: { searchParams: PageProps<"/admin/usuarios">["searchParams"] }) {
  const { pagina: paginaParametro } = await searchParams;
  const { supabase } = await exigirSuperadmin();
  const { data, error } = await supabase.rpc("admin_usuarios");
  if (error) throw new Error("No se pudieron cargar los usuarios.");
  const usuarios = data ?? [];

  if (usuarios.length === 0) {
    return <Vacio icono={<Users className="size-5" />} titulo="Sin usuarios" texto="Aún no se ha registrado nadie." />;
  }

  // La hora actual se lee después del acceso dinámico (Cache Components).
  const hace7 = new Date().getTime() - 7 * 86400e3;
  const conGoogle = usuarios.filter((u) => u.proveedores.includes("google")).length;
  const activos = usuarios.filter((u) => u.ultimo_ingreso && new Date(u.ultimo_ingreso).getTime() >= hace7).length;
  const sinEspacio = usuarios.filter((u) => (u.espacios as EspacioDeUsuario[]).length === 0).length;
  // Las cifras de arriba necesitan a todos; la tabla se pagina en memoria. Para paginar en la base
  // haría falta separar las cifras de admin_usuarios() en otra RPC.
  const pagina = leerPagina(paginaParametro, usuarios.length, POR_PAGINA);
  const visibles = usuarios.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-tarjeta)] bg-linea ring-1 ring-linea lg:grid-cols-4">
        <Cifra titulo="Usuarios" valor={usuarios.length} />
        <Cifra titulo="Activos · 7 días" valor={activos} />
        <Cifra titulo="Con Google" valor={conGoogle} nota={`${usuarios.length - conGoogle} solo con correo`} />
        <Cifra titulo="Sin espacio" valor={sinEspacio} nota="No pertenecen a ningún espacio" />
      </div>

      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta titulo={`Cuentas · ${usuarios.length}`} />
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="border-b border-linea bg-hueso/50 text-left whitespace-nowrap">
                <th scope="col" className="etiqueta px-4 py-2.5 font-medium">Usuario</th>
                <th scope="col" className="etiqueta px-3 py-2.5 font-medium">Espacio y rol</th>
                <th scope="col" className="etiqueta px-3 py-2.5 font-medium">Ingresa con</th>
                <th scope="col" className="etiqueta px-3 py-2.5 font-medium">Último ingreso</th>
                <th scope="col" className="etiqueta px-3 py-2.5 font-medium">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {visibles.map((u) => {
                const nombre = `${u.nombres} ${u.apellidos}`.trim();
                const espacios = u.espacios as EspacioDeUsuario[];
                return (
                  <tr key={u.id} className="transition-colors duration-150 hover:bg-hueso/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <FotoPerfil url={u.avatar_url} nombres={u.nombres} apellidos={u.apellidos} />
                        <div className="min-w-0">
                          <p className="flex min-w-0 items-center gap-1.5 font-medium">
                            <span className="truncate">{nombre || "Sin nombre"}</span>
                            {u.es_superadmin && (
                              <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[var(--radius-chip)] bg-tinta px-1.5 font-mono text-[10px] tracking-[0.06em] text-sobre-tinta uppercase">
                                <ShieldCheck aria-hidden className="size-3" /> Super
                                <span className="sr-only">administrador</span>
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-tenue">
                            <span className="truncate">{u.correo ?? "—"}</span>
                            {!u.confirmado && (
                              <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[var(--radius-chip)] bg-hueso px-1.5 text-xs text-grafito">
                                <span aria-hidden className="size-1.5 rounded-[1px] bg-aviso" /> Sin confirmar
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {espacios.length === 0 ? (
                        <span className="text-tenue">Sin espacio</span>
                      ) : (
                        <ul className="space-y-1">
                          {espacios.map((e) => (
                            <li key={e.id} className="flex items-center gap-2">
                              <Link href={`/admin/espacios/${e.id}`} className="truncate underline decoration-linea underline-offset-2 hover:decoration-tinta">
                                {e.nombre}
                              </Link>
                              <span className="text-xs text-tenue">{ROL[e.rol] ?? e.rol}</span>
                              {e.estado !== "activo" && <InsigniaEspacio estado={e.estado} />}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-3 py-3 text-tenue">{u.proveedores.map((p) => PROVEEDOR[p] ?? p).join(" y ") || "—"}</td>
                    <td className="cifra px-3 py-3 text-xs whitespace-nowrap text-tenue">{u.ultimo_ingreso ? fechaHora(u.ultimo_ingreso) : "Nunca"}</td>
                    <td className="cifra px-3 py-3 text-xs whitespace-nowrap text-tenue">{fechaCorta(u.creado_en)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Paginacion pagina={pagina} total={usuarios.length} porPagina={POR_PAGINA} href={(n) => conParametros("/admin/usuarios", { pagina: n })} />
      </Tarjeta>
    </div>
  );
}
