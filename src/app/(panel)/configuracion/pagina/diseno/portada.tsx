"use client";

import { Campo } from "@/components/ui/campo";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import type { Diseno } from "@/lib/pagina-publica/contenido";

const PORTADAS: { valor: Diseno["portada"]; nombre: string; cuando: string }[] = [
  { valor: "izquierda", nombre: "Foto al lado", cuando: "La más equilibrada: sirve casi siempre." },
  { valor: "retrato", nombre: "Retrato", cuando: "Una foto vertical tuya, enmarcada." },
  { valor: "revista", nombre: "Revista", cuando: "Tu nombre gigante, como una portada." },
  { valor: "centrada", nombre: "Foto de fondo", cuando: "Una foto de ambiente, con el texto al centro." },
  { valor: "abajo", nombre: "Foto de fondo, abajo", cuando: "Deja ver la foto: el texto va abajo." },
  { valor: "tarjeta", nombre: "Tarjeta", cuando: "Una foto amplia y el texto en una tarjeta encima." },
  { valor: "testimonio", nombre: "Testimonio", cuando: "Si ya tienes un resultado que contar." },
  { valor: "minimal", nombre: "Solo texto", cuando: "Sin foto, o con la foto en pequeño." },
];

const FONDOS: { valor: Diseno["fondo"]; nombre: string }[] = [
  { valor: "suave", nombre: "Suave" },
  { valor: "oscuro", nombre: "Oscuro" },
  { valor: "color", nombre: "Color principal" },
];

/** Composición y fondo de la portada, y el texto del botón principal. */
export function EstiloPortada({
  diseno,
  errores,
  alCambiar,
}: {
  diseno: Diseno;
  errores: Record<string, string[] | undefined>;
  alCambiar: <K extends keyof Diseno>(campo: K, valor: Diseno[K]) => void;
}) {
  return (
  <Tarjeta className="overflow-hidden">
    <section aria-labelledby="dis-portada">
      <CabeceraTarjeta id="dis-portada" titulo="Portada" />
      <div className="space-y-5 p-4">
        <p className="text-sm text-tenue">Cómo se ve en computador. En el celular todo se apila: la foto arriba y tu nombre debajo.</p>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Composición</legend>
          <div className="grid grid-cols-2 gap-2">
            {PORTADAS.map((p) => (
              <label
                key={p.valor}
                className="group cursor-pointer rounded-2xl border border-linea p-2 transition-[border-color,background-color,transform] duration-150 ease-salida hover:border-linea-fuerte active:scale-[0.98] has-[:checked]:border-acento has-[:checked]:bg-acento/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento"
              >
                <input type="radio" name="portada" value={p.valor} checked={diseno.portada === p.valor} onChange={() => alCambiar("portada", p.valor)} className="sr-only" />
                <MiniPortada estilo={p.valor} fondo={diseno.fondo} />
                <span className="mt-2 block text-xs font-medium leading-snug">{p.nombre}</span>
                <span className="mt-0.5 block text-xs leading-snug text-tenue">{p.cuando}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm font-medium">Fondo</legend>
          <p className="mb-2 text-xs text-tenue">El color de la portada; con la foto de fondo, también el tono que la cubre para que el texto se lea.</p>
          <div className="flex flex-wrap gap-2">
            {FONDOS.map((f) => (
              <label
                key={f.valor}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-linea px-3.5 text-sm transition-[border-color,background-color,transform] duration-150 ease-salida hover:border-linea-fuerte active:scale-[0.97] has-[:checked]:border-acento has-[:checked]:bg-acento/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento"
              >
                <input type="radio" name="fondo" value={f.valor} checked={diseno.fondo === f.valor} onChange={() => alCambiar("fondo", f.valor)} className="sr-only" />
                <span
                  aria-hidden
                  className={`size-3.5 rounded-[var(--radius-control)] border border-linea-fuerte ${f.valor === "suave" ? "bg-superficie" : f.valor === "oscuro" ? "bg-[#121110]" : ""}`}
                  style={f.valor === "color" ? { backgroundColor: diseno.acento } : undefined}
                />
                {f.nombre}
              </label>
            ))}
          </div>
        </fieldset>

        <Campo
          etiqueta="Texto del botón principal"
          nombre="boton"
          value={diseno.boton}
          maxLength={30}
          onChange={(e) => alCambiar("boton", e.target.value)}
          placeholder="Quiero entrenar contigo"
          errores={errores["diseno.boton"]}
          ayuda="Ej.: Reserva tu evaluación, Empieza hoy."
        />
      </div>
    </section>
  </Tarjeta>
  );
}

/** Esquema de cada composición, con una "foto" gris y el tono elegido: cómo se reparte la portada en ancho. */
function MiniPortada({ estilo, fondo }: { estilo: Diseno["portada"]; fondo: Diseno["fondo"] }) {
  const claras = fondo !== "suave";
  const franja = fondo === "suave" ? "bg-superficie" : fondo === "oscuro" ? "bg-[#121110]" : "bg-acento";
  const velo = fondo === "suave" ? "bg-superficie/75" : fondo === "oscuro" ? "bg-black/55" : "bg-acento/70";
  const foto = "bg-[linear-gradient(135deg,#8a8f98,#4b5058)]";
  const linea = claras ? "bg-white/90" : "bg-tinta/70";
  const tenue = claras ? "bg-white/50" : "bg-tinta/35";
  const boton = claras ? "bg-white" : "bg-acento";
  const texto = (centro = false, ancho = "w-9") => (
    <span className={`flex flex-col gap-1 ${centro ? "items-center" : ""}`}>
      <span className={`h-2 ${ancho} rounded-[var(--radius-control)] ${linea}`} />
      <span className={`h-1.5 w-7 rounded-[var(--radius-control)] ${tenue}`} />
      <span className={`mt-0.5 h-2 w-6 rounded-[var(--radius-control)] ${boton}`} />
    </span>
  );
  const marco = "relative block aspect-[4/3] overflow-hidden rounded-lg border border-linea";

  switch (estilo) {
    case "izquierda":
      return (
        <span aria-hidden className={`${marco} grid grid-cols-2 ${franja}`}>
          <span className="flex items-center p-2">{texto()}</span>
          <span className={foto} />
        </span>
      );
    case "retrato":
      return (
        <span aria-hidden className={`${marco} flex items-center gap-2 p-2 ${franja}`}>
          <span className="flex-1">{texto()}</span>
          <span className="relative h-[85%] w-[38%]">
            <span className={`absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-md ${claras ? "bg-white/25" : "bg-acento/30"}`} />
            <span className={`absolute inset-0 rounded-md ${foto}`} />
          </span>
        </span>
      );
    case "revista":
      return (
        <span aria-hidden className={`${marco} flex flex-col gap-1.5 p-2 ${franja}`}>
          <span className={`h-3.5 w-full rounded-sm ${linea}`} />
          <span className={`h-px w-full ${tenue}`} />
          <span className="grid flex-1 grid-cols-[3fr_2fr] gap-1.5">
            <span className={`rounded-sm ${foto}`} />
            <span className="flex flex-col justify-end gap-1">
              <span className={`h-1.5 w-full rounded-[var(--radius-control)] ${tenue}`} />
              <span className={`h-2 w-5 rounded-[var(--radius-control)] ${boton}`} />
            </span>
          </span>
        </span>
      );
    case "tarjeta":
      return (
        <span aria-hidden className={`${marco} ${foto}`}>
          <span className={`absolute bottom-2 left-2 rounded-md p-1.5 ${franja}`}>{texto(false, "w-8")}</span>
        </span>
      );
    case "testimonio":
      return (
        <span aria-hidden className={`${marco} grid grid-cols-2 items-center gap-1.5 p-2 ${franja}`}>
          <span className="flex flex-col gap-1">
            <span className={`size-3 rounded-[var(--radius-control)] ${foto}`} />
            {texto(false, "w-8")}
          </span>
          <span className={`flex h-[80%] flex-col justify-center gap-1 rounded-md p-1.5 ${claras ? "bg-white/15" : "bg-hueso"}`}>
            <span className={`h-2 w-full rounded-[var(--radius-control)] ${linea}`} />
            <span className={`h-1 w-4/5 rounded-[var(--radius-control)] ${tenue}`} />
            <span className={`h-1 w-3/5 rounded-[var(--radius-control)] ${tenue}`} />
          </span>
        </span>
      );
    case "minimal":
      return (
        <span aria-hidden className={`${marco} flex flex-col justify-center gap-1 p-2.5 ${franja}`}>
          <span className={`h-3 w-4/5 rounded-sm ${linea}`} />
          <span className={`h-3 w-3/5 rounded-sm ${linea}`} />
          <span className={`mt-0.5 h-2 w-7 rounded-[var(--radius-control)] ${boton}`} />
        </span>
      );
    default:
      // Foto de fondo: el texto encima, centrado o abajo.
      return (
        <span aria-hidden className={`${marco} ${foto}`}>
          <span className={`absolute inset-0 ${velo}`} />
          <span className={`relative flex h-full p-2 ${estilo === "centrada" ? "items-center justify-center" : "items-end"}`}>{texto(estilo === "centrada")}</span>
        </span>
      );
  }
}
