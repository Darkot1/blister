import { ImageResponse } from "next/og";

// Lo que se ve al compartir el enlace (WhatsApp, redes, buscadores). Se genera en el build.
export const alt = "Blister Fitness: agenda, alumnos, rutinas y progreso para entrenadores personales";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HIERRO = "#121110";
const TIZA = "#f1ede4";
const SENAL = "#ff5a1f";

/**
 * El cartel de la portada: hierro, tiza y la cinta naranja detrás de "página". Con la letra por defecto de
 * Satori (sin pedir Big Shoulders a Google) para que siga generándose en el build, sin red.
 */
export default function Imagen() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          backgroundColor: HIERRO,
          color: TIZA,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ display: "flex", width: 60, height: 60, borderRadius: 10, background: TIZA, alignItems: "center", justifyContent: "center" }}>
            <svg width="38" height="38" viewBox="0 0 20 20" fill={HIERRO}>
              <rect x="1.5" y="8.75" width="17" height="2.5" rx="0.5" fill={SENAL} />
              <rect x="3.5" y="3" width="3" height="14" rx="0.75" />
              <rect x="8.5" y="5" width="3" height="10" rx="0.75" />
              <rect x="13.5" y="3" width="3" height="14" rx="0.75" />
            </svg>
          </div>
          <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: 1.5, display: "flex" }}>BLISTER</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 92, fontWeight: 800, lineHeight: 1, letterSpacing: -2, textTransform: "uppercase" }}>
          <div style={{ display: "flex" }}>Tu día de entrenador,</div>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            en una sola
            <span style={{ display: "flex", background: SENAL, color: HIERRO, padding: "0 12px" }}>página.</span>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "rgba(241,237,228,0.7)" }}>
          Agenda, alumnos, rutinas y progreso para entrenadores personales.
        </div>
      </div>
    ),
    size,
  );
}
