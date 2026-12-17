import { Marca } from "@/components/comunes/marca";
import { EnlaceBoton } from "@/components/ui/boton";

/** 404: el número en el cartel, grande y tenue, como un marcador sin puntos; el mensaje y la salida debajo. */
export default function NoEncontrado() {
  return (
    <main id="contenido" className="grid min-h-dvh place-items-center px-6 py-12">
      <div className="w-full max-w-md">
        <Marca className="mb-12" />
        <p aria-hidden className="cifra-display text-[9rem] leading-[0.8] text-hueso select-none sm:text-[11rem]">404</p>
        <div className="mt-6 border-t border-linea pt-6">
          <p className="etiqueta">Página no encontrada</p>
          <h1 className="titulo-display mt-2 text-[2.5rem] leading-[0.95]">No encontramos esta página</h1>
          <p className="mt-3 text-tenue">Puede que el enlace esté mal escrito o que el registro ya no exista.</p>
          <EnlaceBoton href="/inicio" className="mt-7">Ir al panel</EnlaceBoton>
        </div>
      </div>
    </main>
  );
}
