"use client";

import { Campo } from "@/components/ui/campo";
import { HORAS_RESPUESTA } from "@/lib/pagina-publica/contenido";
import { Consejo, Ejemplos } from "../ayudas";
import { Bloque, type PropsPaso, claseOpcion } from "./comun";

const OFERTAS = ["Primera sesión de valoración gratis", "Semana de prueba sin costo", "Plan de 4 semanas con evaluación incluida", "Primera clase en línea gratis"];

export function PasoContacto({ b, cambiar, errores, creando }: PropsPaso) {
  return (
    <div className="space-y-6">
      <Bloque id="b-oferta" titulo="Un motivo para escribir hoy">
        <Campo
          etiqueta="Oferta para empezar (opcional)"
          nombre="oferta_inicial"
          value={b.oferta_inicial}
          onChange={(e) => cambiar("oferta_inicial", e.target.value)}
          maxLength={80}
          placeholder="Ej.: Primera sesión de valoración gratis"
          errores={errores.oferta_inicial}
          ayuda="Va junto al botón principal y en el formulario."
        />
        <Ejemplos ejemplos={OFERTAS} alElegir={(t) => cambiar("oferta_inicial", t)} />
        <Consejo abierto={creando}>
          <ul>
            <li>Una sola oferta, clara y de bajo riesgo para quien llega: probar sin pagar o con una evaluación incluida.</li>
            <li>Solo lo que de verdad ofreces. Nada de «últimos cupos» si no es cierto: se nota y resta confianza.</li>
          </ul>
        </Consejo>
      </Bloque>

      <Bloque id="b-respuesta" titulo="Cuánto tardas en responder">
        <fieldset>
          <legend className="sr-only">Respondes las solicitudes en</legend>
          <div className="flex flex-wrap gap-2">
            {[["", "Sin indicar"], ...HORAS_RESPUESTA.map((h) => [String(h), `Menos de ${h} h`])].map(([valor, texto]) => (
              <label key={valor} className={claseOpcion}>
                <input type="radio" name="respuesta_horas" value={valor} checked={b.respuesta_horas === valor} onChange={() => cambiar("respuesta_horas", valor)} className="sr-only" />
                {texto}
              </label>
            ))}
          </div>
          {errores.respuesta_horas && <p className="mt-1.5 text-sm text-peligro">{errores.respuesta_horas[0]}</p>}
        </fieldset>
        <p className="text-sm text-tenue">Se promete en la página. Quien escribe y recibe respuesta rápido casi siempre empieza: elige un plazo que puedas cumplir.</p>
      </Bloque>

      <Bloque id="b-canales" titulo="Dónde más te pueden escribir">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta="WhatsApp (opcional)"
            nombre="whatsapp"
            type="tel"
            inputMode="tel"
            value={b.whatsapp}
            onChange={(e) => cambiar("whatsapp", e.target.value)}
            placeholder="+57 300 123 4567"
            errores={errores.whatsapp}
            ayuda="Será público. Muchos prefieren escribir por aquí."
          />
          <Campo
            etiqueta="Instagram (opcional)"
            nombre="instagram"
            value={b.instagram}
            onChange={(e) => cambiar("instagram", e.target.value)}
            placeholder="tu_usuario"
            errores={errores.instagram}
          />
        </div>
      </Bloque>
    </div>
  );
}
