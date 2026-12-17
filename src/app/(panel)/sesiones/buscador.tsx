import Form from "next/form";
import { Search } from "lucide-react";
import { claseControl } from "@/components/ui/campo";

/** Buscador de la página: va en el encabezado para que se vea siempre, en la vista general y en la de un alumno. */
export function Buscador({ q, ocultos = {}, marcador }: { q: string; ocultos?: Record<string, string | undefined>; marcador: string }) {
  return (
    <Form action="/sesiones" className="relative w-full sm:w-72" role="search">
      {Object.entries(ocultos).map(([nombre, valor]) => valor && <input key={nombre} type="hidden" name={nombre} value={valor} />)}
      <label>
        <span className="sr-only">{marcador}</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tenue" />
        <input name="q" type="search" defaultValue={q} placeholder={marcador} className={`${claseControl} pl-9`} />
      </label>
    </Form>
  );
}
