/**
 * Piezas compartidas de las tarjetas de conexión en Ajustes (Google, Telegram): el estado en la cabecera,
 * la lista numerada de lo que hace y el aviso de falta de configuración en el servidor.
 */

/** Estado de una conexión para la cabecera de la tarjeta: marca cuadrada + texto (nunca solo color). */
export function EstadoConexion({ conectado }: { conectado: boolean }) {
  return (
    // Igual que el "Visible / Apagada" de la tarjeta de la página pública.
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${conectado ? "text-exito" : "text-tenue"}`}>
      <span aria-hidden className={`size-1.5 rounded-[1px] ${conectado ? "bg-exito" : "bg-tenue/60"}`} />
      {conectado ? "Conectado" : "Sin conectar"}
    </span>
  );
}

/** Lo que hace una conexión, como renglones numerados de planilla (01, 02…). */
export function ListaNumerada({ children }: { children: React.ReactNode[] }) {
  return (
    <ol className="divide-y divide-linea border-y border-linea text-sm">
      {children.map((item, i) => (
        <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2 py-2.5">
          <span aria-hidden className="cifra pt-px text-xs text-tenue">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className="text-grafito">{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** El servidor aún no tiene las credenciales: se dice qué variables faltan, en mono. */
export function FaltaConfigurar({ texto, variables }: { texto: string; variables: string[] }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 px-3 py-2.5 text-sm text-tenue">
      <p>{texto}</p>
      <p className="mt-1.5 flex flex-wrap gap-1.5">
        {variables.map((v) => (
          <code key={v} className="rounded-[var(--radius-chip)] bg-hueso px-1.5 py-0.5 font-mono text-xs text-grafito">
            {v}
          </code>
        ))}
      </p>
    </div>
  );
}

/** Fila "conectado con…" de una conexión activa: rótulo mono arriba, dato abajo. */
export function DatoConexion({ etiqueta, valor, desde }: { etiqueta: string; valor?: React.ReactNode; desde: string }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4">
      <div className="min-w-0">
        <dt className="etiqueta">{etiqueta}</dt>
        <dd className="mt-1 truncate font-medium">{valor ?? "Tu cuenta"}</dd>
      </div>
      <div className="text-right">
        <dt className="etiqueta">Desde</dt>
        <dd className="cifra mt-1 text-sm text-grafito">{desde}</dd>
      </div>
    </dl>
  );
}
