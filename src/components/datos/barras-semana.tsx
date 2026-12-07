/**
 * Barras de una sola serie (citas por día). Sin leyenda: el título de la tarjeta la nombra.
 * Se lee como la semana en la planilla: lo que ya pasó en tinta, hoy en naranja (lo que pasa ahora)
 * y lo que viene en contorno (agendado, aún no ocurre). Cada barra lleva su valor encima y un `title`
 * con el detalle; la tabla oculta es la versión accesible. Sin animación: el panel se abre muchas veces al día.
 */
export function BarrasSemana({
  datos,
  hoy,
}: {
  datos: { fecha: string; etiqueta: string; valor: number }[];
  hoy: string;
}) {
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <figure className="flex flex-col">
      <div aria-hidden className="relative grid h-28 grid-cols-7 gap-2 sm:gap-3">
        {/* Regla de la mitad, como el renglón de una planilla. */}
        <span className="pointer-events-none absolute inset-x-0 top-[calc(50%+0.625rem)] border-t border-dashed border-linea" />
        {datos.map((d) => {
          const esHoy = d.fecha === hoy;
          const futuro = d.fecha > hoy;
          return (
            <div key={d.fecha} className="relative flex flex-col items-center gap-1.5" title={`${d.etiqueta}: ${d.valor} ${d.valor === 1 ? "cita" : "citas"}`}>
              <span className={`cifra text-xs ${esHoy ? "font-semibold text-tinta" : d.valor ? "text-grafito" : "text-tenue/60"}`}>{d.valor}</span>
              <div className="flex min-h-0 w-full flex-1 items-end justify-center">
                <span
                  className={`w-full max-w-9 rounded-t-[2px] ${
                    !d.valor ? "bg-linea" : esHoy ? "bg-acento" : futuro ? "border border-b-0 border-linea-fuerte bg-hueso/60" : "bg-tinta/80"
                  }`}
                  style={{ height: d.valor ? `${(d.valor / maximo) * 100}%` : 2 }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="grid grid-cols-7 gap-2 border-t border-linea-fuerte/60 pt-2 sm:gap-3">
        {datos.map((d) => (
          <span key={d.fecha} className={`etiqueta text-center ${d.fecha === hoy ? "font-semibold text-tinta" : ""}`}>
            {d.etiqueta.split(" ")[0]}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Citas por día de esta semana</caption>
        <tbody>
          {datos.map((d) => (
            <tr key={d.fecha}><th scope="row">{d.etiqueta}</th><td>{d.valor}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
