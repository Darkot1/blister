"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImageUp, Trash2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { AjustarFoto } from "@/app/(app)/configuracion/pagina/ajustar-foto";

/** Más grande que esto ni el navegador la recorta con soltura; la que se sube es un WebP pequeño. */
const MAXIMO_ORIGINAL = 15 * 1024 * 1024;
const TIPOS = ["image/jpeg", "image/png", "image/webp"];

type Resultado = { error?: string };

/**
 * Botón de cámara sobre una foto de perfil: abre un diálogo para elegir otra foto o, en el celular,
 * tomarla con la cámara (se encuadra cuadrada,
 * se sube directo a Storage con un enlace firmado y luego se guarda) o para quitar la actual.
 * Las acciones de servidor deciden la ruta y vuelven a comprobar que es de quien la sube.
 */
export function CambiarFoto({
  children,
  de,
  hayFoto,
  camara = "user",
  pedirEnlace,
  guardar,
  quitar,
}: {
  /** La foto (o las iniciales) que se muestra ahora. */
  children: React.ReactNode;
  /** «tu foto», «la foto de Caro»: para los textos y el lector de pantalla. */
  de: string;
  hayFoto: boolean;
  /** Qué cámara abre «Tomar foto» en el celular: la frontal para uno mismo, la trasera para fotografiar a otro. */
  camara?: "user" | "environment";
  pedirEnlace: () => Promise<{ ruta: string; url: string } | { error: string }>;
  guardar: (ruta: string) => Promise<Resultado>;
  quitar: () => Promise<Resultado>;
}) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const entradaCamara = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [porAjustar, setPorAjustar] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [quitando, iniciarQuitar] = useTransition();

  const elegir = (archivo: File | undefined) => {
    if (entrada.current) entrada.current.value = "";
    if (entradaCamara.current) entradaCamara.current.value = "";
    if (!archivo) return;
    if (!TIPOS.includes(archivo.type)) return setError("Elige una foto en JPG, PNG o WebP.");
    if (archivo.size > MAXIMO_ORIGINAL) return setError("Esa foto pesa demasiado. Prueba con una de menos de 15 MB.");
    setError(null);
    setAbierto(false);
    setPorAjustar(archivo);
  };

  const subir = async (recorte: Blob) => {
    setSubiendo(true);
    setError(null);
    try {
      const destino = await pedirEnlace();
      if ("error" in destino) throw new Error(destino.error);
      const respuesta = await fetch(destino.url, {
        method: "PUT",
        body: recorte,
        headers: { "content-type": "image/webp", "cache-control": "max-age=31536000", "x-upsert": "false" },
      });
      if (!respuesta.ok) throw new Error("No se pudo subir la foto. Inténtalo de nuevo.");
      const { error } = await guardar(destino.ruta);
      if (error) throw new Error(error);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No se pudo subir la foto. Inténtalo de nuevo.");
      setAbierto(true);
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <>
      <div className="relative shrink-0">
        {children}
        <button
          type="button"
          onClick={() => setAbierto(true)}
          disabled={subiendo}
          aria-label={hayFoto ? `Cambiar ${de}` : `Poner ${de}`}
          className="absolute -right-1.5 -bottom-1.5 grid size-7 place-items-center rounded-full border border-linea bg-superficie text-grafito shadow-sm transition-colors hover:text-tinta disabled:opacity-60"
        >
          <Camera aria-hidden className={`size-3.5 ${subiendo ? "animate-pulse" : ""}`} />
        </button>
      </div>

      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo={hayFoto ? `Cambiar ${de}` : `Poner ${de}`}>
        <p className="text-sm text-tenue">
          <span className="pointer-coarse:hidden">Elige una foto</span>
          <span className="hidden pointer-coarse:inline">Toma una foto o elige una</span> en JPG, PNG o WebP. Antes de
          guardarla podrás encuadrarla.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-peligro">
            {error}
          </p>
        )}
        <input
          ref={entrada}
          type="file"
          accept={TIPOS.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => elegir(e.target.files?.[0])}
        />
        {/* En el celular, capture abre la cámara directamente; la foto que toma llega en JPG. */}
        <input
          ref={entradaCamara}
          type="file"
          accept="image/*"
          capture={camara}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => elegir(e.target.files?.[0])}
        />
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          {hayFoto && (
            <Boton
              type="button"
              variante="fantasma"
              className="sm:mr-auto"
              disabled={quitando}
              onClick={() =>
                iniciarQuitar(async () => {
                  const { error } = await quitar();
                  if (error) return setError(error);
                  setAbierto(false);
                  router.refresh();
                })
              }
            >
              <Trash2 aria-hidden className="size-4" /> {quitando ? "Quitando…" : "Quitar foto"}
            </Boton>
          )}
          <Boton type="button" variante="secundario" onClick={() => setAbierto(false)}>
            Cancelar
          </Boton>
          <div className="hidden pointer-coarse:flex">
            <Boton type="button" variante="secundario" className="w-full" onClick={() => entradaCamara.current?.click()}>
              <Camera aria-hidden className="size-4" /> Tomar foto
            </Boton>
          </div>
          <Boton type="button" onClick={() => entrada.current?.click()}>
            <ImageUp aria-hidden className="size-4" /> Elegir foto
          </Boton>
        </div>
      </Dialogo>

      <AjustarFoto
        archivo={porAjustar}
        proporcion={1}
        anchoSalida={512}
        titulo="Encuadrar la foto"
        texto="Arrastra la foto para encuadrarla y usa el zoom para acercarla. Lo que ves en el recuadro es lo que se guardará."
        queEs={de}
        alCancelar={() => setPorAjustar(null)}
        alConfirmar={(recorte) => {
          setPorAjustar(null);
          void subir(recorte);
        }}
      />
    </>
  );
}
