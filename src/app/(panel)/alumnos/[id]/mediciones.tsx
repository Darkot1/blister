import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CabeceraTarjeta, Tarjeta, Vacio } from "@/components/ui/tarjeta";
import { fechaCorta, numero } from "@/lib/formato";
import type { MedicionFila } from "@/lib/supabase/tipos-bd";
import { registrarMedicion } from "../acciones";
import { FormularioMedicion } from "./componentes";

const COLUMNAS: { clave: keyof MedicionFila; titulo: string }[] = [
  { clave: "peso_kg", titulo: "Peso (kg)" },
  { clave: "grasa_corporal_pct", titulo: "Grasa (%)" },
  { clave: "cintura_cm", titulo: "Cintura" },
  { clave: "cadera_cm", titulo: "Cadera" },
  { clave: "pecho_cm", titulo: "Pecho" },
  { clave: "brazo_izq_cm", titulo: "Brazo izq." },
  { clave: "brazo_der_cm", titulo: "Brazo der." },
  { clave: "muslo_izq_cm", titulo: "Muslo izq." },
  { clave: "muslo_der_cm", titulo: "Muslo der." },
  { clave: "estatura_cm", titulo: "Estatura" },
];

export function Mediciones({
  alumnoId,
  historial,
  total,
  archivado,
  hoy,
}: {
  alumnoId: string;
  historial: MedicionFila[];
  total: number;
  archivado: boolean;
  hoy: string;
}) {
  const columnas = COLUMNAS.filter((c) => historial.some((m) => m[c.clave] !== null));
  return (
    <Tarjeta className="min-w-0 overflow-hidden">
      <section aria-labelledby="titulo-mediciones">
        <CabeceraTarjeta
          id="titulo-mediciones"
          titulo={`Mediciones${total ? ` · ${total}` : ""}`}
        />
        {!archivado && <div className="border-b border-linea px-4 py-3"><FormularioMedicion accion={registrarMedicion.bind(null, alumnoId)} hoy={hoy} /></div>}
        {historial.length === 0 ? (
          <div className="p-4">
            <Vacio
              titulo="Sin mediciones"
              texto="La primera servirá como punto de partida para ver su progreso."
              className="py-8"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="etiqueta bg-hueso/50 text-left">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Fecha</th>
                  {columnas.map((c) => (
                    <th key={c.clave} scope="col" className="px-3 py-2.5 text-right font-medium whitespace-nowrap">{c.titulo}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {historial.map((m, i) => (
                  // La medición más reciente es la vigente: muesca de acento, como la fila "ahora".
                  // La muesca va en la primera celda: un ::before en el <tr> se volvería una celda más.
                  <tr key={m.id} className={i === 0 ? "bg-hueso/60" : "transition-colors duration-150 hover:bg-hueso/40"}>
                    <th scope="row" className={`cifra px-4 py-2.5 text-left font-medium whitespace-nowrap ${i === 0 ? "muesca" : ""}`}>
                      {fechaCorta(m.medido_en)}
                      {i === 0 && <span className="sr-only"> (la más reciente)</span>}
                    </th>
                    {columnas.map((c) => (
                      <td key={c.clave} className={`cifra px-3 py-2.5 text-right ${i === 0 ? "text-tinta" : "text-grafito"}`}>{numero(m[c.clave] as number | null)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {(total) > historial.length && (
              <Link
                href={`/progreso?alumno=${alumnoId}`}
                className="flex items-center justify-between border-t border-linea bg-hueso/50 px-4 py-2.5 text-sm font-medium text-grafito transition-colors hover:text-tinta"
              >
                <span>
                  Las <span className="cifra">{historial.length}</span> más recientes · ver las <span className="cifra">{total}</span> en Progreso
                </span>
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            )}
          </div>
        )}
      </section>
    </Tarjeta>
  );
}
