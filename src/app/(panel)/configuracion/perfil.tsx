import { LogOut } from "lucide-react";
import { CambiarFoto } from "@/components/comunes/cambiar-foto";
import { FotoPerfil } from "@/components/comunes/foto-perfil";
import { clasesBoton } from "@/components/ui/boton";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { salir } from "@/app/(auth)/acciones";
import { enlaceSubidaFotoPerfil, guardarFotoPerfil, quitarFotoPerfil } from "./acciones";

/** La cuenta del entrenador en Ajustes: foto (se puede cambiar), nombre, datos de acceso y cerrar sesión. */
export function TarjetaPerfil({
  nombre,
  correo,
  perfil,
  filas,
}: {
  nombre: string;
  correo: string | null;
  perfil: { avatar_url: string | null; nombres: string; apellidos: string } | null;
  filas: [string, string][];
}) {
  return (
    <Tarjeta className="overflow-hidden">
      <section aria-labelledby="titulo-perfil">
        <CabeceraTarjeta id="titulo-perfil" titulo="Mi perfil" />
        <div className="flex items-center gap-4 p-5">
          <CambiarFoto
            de="tu foto"
            hayFoto={Boolean(perfil?.avatar_url)}
            pedirEnlace={enlaceSubidaFotoPerfil}
            guardar={guardarFotoPerfil}
            quitar={quitarFotoPerfil}
          >
            <FotoPerfil url={perfil?.avatar_url} nombres={perfil?.nombres ?? ""} apellidos={perfil?.apellidos ?? ""} tamano="xl" />
          </CambiarFoto>
          <div className="min-w-0">
            <p className="titulo-display truncate text-[1.75rem] leading-none sm:text-[2rem]">{nombre || "Sin nombre"}</p>
            <p className="mt-1.5 truncate text-sm text-tenue">{correo}</p>
            {!perfil?.avatar_url && <p className="mt-1.5 text-xs text-tenue">Toca la cámara para poner tu foto.</p>}
          </div>
        </div>
        {/* Ficha de planilla: rótulo mono a la izquierda, dato a la derecha, una regla por renglón. */}
        <dl className="divide-y divide-linea border-t border-linea text-sm">
          {filas.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="grid grid-cols-1 gap-1 px-5 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-baseline sm:gap-3">
              <dt className="etiqueta">{etiqueta}</dt>
              <dd className={`truncate ${etiqueta === "Miembro desde" ? "cifra" : ""}`}>{valor}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-end border-t border-linea px-5 py-4">
          <form action={salir}>
            <button type="submit" className={clasesBoton("fantasma")}>
              <LogOut aria-hidden className="size-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      </section>
    </Tarjeta>
  );
}
