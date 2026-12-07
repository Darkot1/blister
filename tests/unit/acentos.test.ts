import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACENTOS, ACENTO_PREDETERMINADO, cssAcentos, esAcento } from "@/lib/acentos";

/** Luminancia relativa (WCAG 2) de un color "#rrggbb". */
const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Tokens de globals.css: hierro (oscuro), papel (claro) y la tinta que va encima del acento.
const HIERRO = "#121110";
const PAPEL = "#f3f0e8";
const TINTA_CLARO = "#171512";

describe("colores de señal", () => {
  it("el naranja es el predeterminado", () => {
    expect(ACENTO_PREDETERMINADO).toBe("naranja");
    expect(ACENTOS[0].valor).toBe("naranja");
  });

  it.each(ACENTOS.map((a) => [a.nombre, a] as const))("%s se lee en los dos temas", (_, a) => {
    // Tema oscuro: el acento como texto sobre el hierro y la tinta oscura encima del botón.
    expect(contraste(a.osc, HIERRO)).toBeGreaterThanOrEqual(4.5);
    // Tema claro: texto tinta encima del botón (AA) y el acento como texto o borde sobre el papel.
    expect(contraste(a.cla, TINTA_CLARO)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(a.cla, PAPEL)).toBeGreaterThanOrEqual(3);
  });

  it("valida los nombres", () => {
    expect(esAcento("azul")).toBe(true);
    expect(esAcento("rojo")).toBe(false);
    expect(esAcento(null)).toBe(false);
  });

  it("genera un bloque CSS por cada color salvo el naranja", () => {
    expect(cssAcentos.match(/data-acento=/g)).toHaveLength(ACENTOS.length - 1);
    expect(cssAcentos).not.toContain('data-acento="naranja"');
  });

  it("la base de datos acepta exactamente los mismos colores", () => {
    // El check de perfiles.acento repite la lista: si se añade un color aquí, hace falta una migración.
    const carpeta = join(process.cwd(), "supabase/migrations");
    const sql = readdirSync(carpeta)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(carpeta, f), "utf8"))
      .join("\n");
    const ultimo = [...sql.matchAll(/perfiles_acento_valido check \(acento in \(([^)]*)\)/g)].at(-1);
    expect(ultimo).toBeDefined();
    const enBase = [...ultimo![1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
    expect(enBase).toEqual(ACENTOS.map((a) => a.valor).sort());
  });
});
