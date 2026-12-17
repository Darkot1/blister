"use client";

import { Crop, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { m } from "motion/react";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { urlFoto } from "@/lib/pagina-publica/contenido";
import { Consejo, Ejemplos } from "../ayudas";
import { Bloque, type PropsPaso } from "./comun";

const TITULARES = [
  "Te ayudo a ganar fuerza y moverte sin dolor, con 3 sesiones por semana",
  "Entrenamiento para mujeres que quieren volver a entrenar con confianza",
  "Prepárate para tu primera carrera de 10K con un plan hecho para ti",
  "Pierde grasa sin dietas extremas: entrenamiento y hábitos que sí se sostienen",
];

export function PasoPortada({
  b,
  cambiar,
  errores,
  creando,
  foto,
}: PropsPaso & { foto: { subiendo: boolean; elegir: () => void; reajustar: () => void } }) {
  return (
    <div className="space-y-6">
      <Bloque id="b-foto" titulo="Tu foto">
        {b.foto_ruta ? (
          <m.div
            key={b.foto_ruta}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: CURVA_SALIDA }}
            className="relative overflow-hidden rounded-2xl border border-linea"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del editor, ya reducida al subirla */}
            <img src={urlFoto(b.foto_ruta)!} alt="Foto de portada" className="aspect-[16/9] w-full object-cover" />
            <div className="grid grid-cols-3 gap-1.5 border-t border-linea p-2 sm:absolute sm:right-2 sm:bottom-2 sm:flex sm:border-0 sm:p-0">
              <Boton type="button" variante="secundario" className="tactil h-8 bg-superficie/90 px-2.5 backdrop-blur" disabled={foto.subiendo} onClick={foto.reajustar}>
                <Crop aria-hidden className="size-4" /> Ajustar
              </Boton>
              <Boton type="button" variante="secundario" className="tactil h-8 bg-superficie/90 px-2.5 backdrop-blur" disabled={foto.subiendo} onClick={foto.elegir}>
                <ImagePlus aria-hidden className="size-4" /> Cambiar
              </Boton>
              <Boton type="button" variante="peligro" className="tactil h-8 bg-superficie/90 px-2.5 backdrop-blur" disabled={foto.subiendo} onClick={() => cambiar("foto_ruta", null)}>
                <Trash2 aria-hidden className="size-4" /> Quitar
              </Boton>
            </div>
          </m.div>
        ) : (
          <button
            type="button"
            disabled={foto.subiendo}
            onClick={foto.elegir}
            className="group flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-linea-fuerte/70 bg-hueso/20 px-4 text-center text-sm text-tenue transition-[border-color,color,background-color,transform] duration-200 ease-salida hover:border-tinta hover:bg-hueso/40 hover:text-tinta active:scale-[0.99] disabled:opacity-60"
          >
            {foto.subiendo ? (
              <LoaderCircle aria-hidden className="size-6 animate-spin" />
            ) : (
              <span className="grid size-12 place-items-center rounded-[var(--radius-control)] bg-hueso transition-transform duration-300 ease-salida group-hover:-translate-y-0.5">
                <ImagePlus aria-hidden className="size-5" />
              </span>
            )}
            {foto.subiendo ? "Subiendo…" : "Sube una foto tuya entrenando a alguien"}
            <span className="text-xs">JPG, PNG o WebP. Mejor horizontal.</span>
          </button>
        )}
        <Consejo titulo="Qué foto funciona mejor" abierto={creando}>
          <ul>
            <li>Tú, de frente o entrenando a alguien. Una cara genera más confianza que un gimnasio vacío.</li>
            <li>Buena luz y sin filtros fuertes. Una foto real vale más que una de banco de imágenes.</li>
            <li>Horizontal: en el computador va al lado de tu nombre; en el celular, arriba.</li>
          </ul>
        </Consejo>
      </Bloque>

      <Bloque id="b-titular" titulo="Tu promesa">
        <Campo
          etiqueta="Frase bajo tu nombre"
          nombre="titular"
          value={b.titular}
          onChange={(e) => cambiar("titular", e.target.value)}
          maxLength={120}
          placeholder="Ej.: Te ayudo a ganar fuerza y moverte sin dolor"
          errores={errores.titular}
          ayuda={`${b.titular.length}/120. Habla del resultado de tu alumno, no de ti.`}
        />
        <Ejemplos ejemplos={TITULARES} alElegir={(t) => cambiar("titular", t)} />
        <Consejo abierto={creando}>
          <p>Una buena promesa responde «¿qué consigo yo?». Fórmula: <strong className="font-medium text-tinta">a quién ayudas + qué logra + en qué condiciones</strong>.</p>
          <ul>
            <li>Concreta mejor que grandilocuente: «3 sesiones por semana» convence más que «el mejor entrenamiento».</li>
            <li>Háblale de tú a tu alumno ideal.</li>
            <li>Nada de promesas que no puedes cumplir («−10 kg en un mes»).</li>
          </ul>
        </Consejo>
      </Bloque>
    </div>
  );
}
