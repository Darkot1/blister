"use client";

import { Plus, Trash2 } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Boton } from "@/components/ui/boton";
import { Campo, claseAreaTexto, claseControl } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { MAX_TESTIMONIOS } from "@/lib/pagina-publica/contenido";
import type { Testimonio } from "@/lib/supabase/tipos-bd";
import { Consejo, TextoCopiable } from "../ayudas";
import { nuevaClave } from "../modelo";
import { Bloque, type PropsPaso, claseIcono } from "./comun";

const MENSAJE_TESTIMONIO =
  "Hola, ¿cómo vas? Estoy armando mi página para conseguir nuevos alumnos. ¿Me escribirías 2 o 3 frases sobre cómo te ha ido entrenando conmigo y qué has logrado? ¿Me autorizas a publicarlo con tu nombre y la inicial de tu apellido? ¡Gracias!";

export function PasoConfianza({ b, cambiar, actualizar, errores, creando }: PropsPaso) {
  const quieto = useReducedMotion();
  const cambiarTestimonio = (i: number, campo: keyof Testimonio, valor: string) =>
    actualizar((x) => ({ ...x, testimonios: x.testimonios.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)) }));

  return (
    <div className="space-y-6">
      <Bloque id="b-testimonios" titulo="Lo que dicen tus alumnos" accion={<span className="text-xs tabular-nums text-tenue">{b.testimonios.length}/{MAX_TESTIMONIOS}</span>}>
        <p className="text-sm text-tenue">
          Es lo que más convence a alguien que no te conoce. Publica solo testimonios reales y con permiso, con el nombre como lo autoricen (p. ej., «Laura G.»).
        </p>
        {errores.testimonios && <p className="text-sm text-peligro">{errores.testimonios[0]}</p>}
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
          {b.testimonios.map((t, i) => (
            <m.li
              key={t.clave}
              layout={!quieto}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: quieto ? 0 : 0.24, ease: CURVA_SALIDA }}
              className="overflow-hidden"
            >
            <div className="space-y-2 rounded-2xl border border-linea p-3">
              <div className="flex items-center gap-1.5">
                <label className="sr-only" htmlFor={`testimonio-nombre-${t.clave}`}>Quién lo dice (testimonio {i + 1})</label>
                <input
                  id={`testimonio-nombre-${t.clave}`}
                  value={t.nombre}
                  onChange={(e) => cambiarTestimonio(i, "nombre", e.target.value)}
                  maxLength={40}
                  placeholder="Quién lo dice. Ej.: Laura G."
                  aria-invalid={Boolean(errores[`testimonios.${i}.nombre`])}
                  className={`${claseControl} h-9 min-w-0`}
                />
                <button type="button" onClick={() => cambiar("testimonios", b.testimonios.filter((_, j) => j !== i))} aria-label={`Eliminar testimonio ${i + 1}`} className={`${claseIcono} hover:bg-peligro/10 hover:text-peligro`}>
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </div>
              <label className="sr-only" htmlFor={`testimonio-texto-${t.clave}`}>Testimonio {i + 1}</label>
              <textarea
                id={`testimonio-texto-${t.clave}`}
                value={t.texto}
                onChange={(e) => cambiarTestimonio(i, "texto", e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="Lo que dice, con sus palabras."
                aria-invalid={Boolean(errores[`testimonios.${i}.texto`])}
                className={claseAreaTexto}
              />
              <label className="sr-only" htmlFor={`testimonio-resultado-${t.clave}`}>Resultado (testimonio {i + 1}, opcional)</label>
              <input
                id={`testimonio-resultado-${t.clave}`}
                value={t.resultado}
                onChange={(e) => cambiarTestimonio(i, "resultado", e.target.value)}
                maxLength={60}
                placeholder="Resultado (opcional). Ej.: Corrí mis primeros 10K"
                className={`${claseControl} h-9`}
              />
              {(errores[`testimonios.${i}.nombre`] || errores[`testimonios.${i}.texto`]) && (
                <p className="text-xs text-peligro">{(errores[`testimonios.${i}.nombre`] ?? errores[`testimonios.${i}.texto`])![0]}</p>
              )}
            </div>
            </m.li>
          ))}
          </AnimatePresence>
        </ul>
        <Boton
          type="button"
          variante="secundario"
          disabled={b.testimonios.length >= MAX_TESTIMONIOS}
          onClick={() => cambiar("testimonios", [...b.testimonios, { nombre: "", texto: "", resultado: "", clave: nuevaClave() }])}
        >
          <Plus aria-hidden className="size-4" /> Añadir testimonio
        </Boton>
        <Consejo titulo="¿Aún no tienes testimonios? Pídelos así" abierto={creando && b.testimonios.length === 0}>
          <p>Escríbele a dos o tres alumnos contentos. Uno con un resultado concreto («bajé 2 tallas», «volví a correr») vale por diez genéricos.</p>
          <TextoCopiable etiqueta="Mensaje para enviar por WhatsApp" texto={MENSAJE_TESTIMONIO} />
        </Consejo>
      </Bloque>

      <Bloque id="b-experiencia" titulo="Tu experiencia">
        <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <Campo
            etiqueta="Años entrenando"
            nombre="experiencia_anos"
            inputMode="numeric"
            value={b.experiencia_anos}
            onChange={(e) => cambiar("experiencia_anos", e.target.value.replace(/\D/g, "").slice(0, 2))}
            errores={errores.experiencia_anos}
          />
          <Campo
            etiqueta="Certificaciones y estudios"
            nombre="certificaciones"
            value={b.certificaciones}
            onChange={(e) => cambiar("certificaciones", e.target.value)}
            maxLength={400}
            placeholder="Ej.: NSCA-CPT, Licenciado en Educación Física"
            errores={errores.certificaciones}
            ayuda="Sepáralas con comas. Salen como cifras junto a tu nombre."
          />
        </div>
      </Bloque>
    </div>
  );
}
