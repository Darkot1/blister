/**
 * Esfuerzo de la sesión (RPE 1–10) como una regleta de botones: un toque en el gimnasio, sin abrir una lista.
 * Son radios nativos (flechas del teclado, lectores de pantalla) con el mismo nombre de campo que antes.
 */
export function EscalaRpe() {
  const opciones = [{ valor: "", texto: "—", nombre: "Sin anotar" }, ...Array.from({ length: 10 }, (_, i) => ({ valor: String(i + 1), texto: String(i + 1), nombre: String(i + 1) }))];
  return (
    <fieldset>
      <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-sm font-medium text-grafito">
        ¿Qué tan dura fue? <span className="etiqueta">RPE de la sesión</span>
      </legend>
      <div className="grid grid-cols-6 gap-1 rounded-[var(--radius-control)] bg-hueso p-0.5 sm:grid-cols-11">
        {opciones.map((o) => (
          <label
            key={o.valor || "nada"}
            className="relative grid h-11 cursor-pointer place-items-center rounded-[calc(var(--radius-control)-2px)] text-grafito transition-[background-color,color,transform] duration-150 ease-salida select-none hover:text-tinta active:scale-[0.94] has-checked:bg-tinta has-checked:text-sobre-tinta has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acento"
          >
            <input type="radio" name="rpe_sesion" value={o.valor} defaultChecked={o.valor === ""} aria-label={o.nombre} className="sr-only" />
            <span aria-hidden className="cifra text-base font-semibold">{o.texto}</span>
          </label>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-tenue">
        <span>1 · muy suave</span>
        <span>10 · máximo</span>
      </p>
    </fieldset>
  );
}
