/**
 * Logo: una placa tiza con tres discos de pesas de perfil y la barra en naranja señal (el único naranja
 * decorativo de la marca), junto al nombre en el cartel condensado y "Fitness" en mono, como un sello.
 * `oscuro`: sobre un fondo siempre oscuro (portada, panel de acceso), aunque la app esté en claro.
 */
export function Marca({ oscuro = false, className = "" }: { oscuro?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        aria-hidden
        className={`grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] ${oscuro ? "bg-[#f1ede4] text-[#121110]" : "bg-tinta text-sobre-tinta"}`}
      >
        <svg viewBox="0 0 20 20" className="size-5" fill="currentColor">
          <rect x="1.5" y="8.75" width="17" height="2.5" rx="0.5" className="fill-acento" />
          <rect x="3.5" y="3" width="3" height="14" rx="0.75" />
          <rect x="8.5" y="5" width="3" height="10" rx="0.75" />
          <rect x="13.5" y="3" width="3" height="14" rx="0.75" />
        </svg>
      </span>
      <span className={`titulo-display flex items-baseline gap-1.5 text-[1.375rem] leading-none tracking-[0.03em] uppercase ${oscuro ? "text-[#f1ede4]" : ""}`}>
        Blister
        <span className={`font-mono text-[0.6rem] font-medium tracking-[0.16em] ${oscuro ? "text-[#f1ede4]/55" : "text-tenue"}`}>Fitness</span>
      </span>
    </span>
  );
}
