import { numero } from "@/lib/formato";

/** Escala con marcas redondas (1, 2, 2,5 o 5 × 10ⁿ), con aire arriba y abajo. */
export function escala(minimo: number, maximo: number) {
  let lo = minimo;
  let hi = maximo;
  if (hi - lo < 1e-9) {
    lo -= Math.max(1, Math.abs(lo) * 0.05);
    hi += Math.max(1, Math.abs(hi) * 0.05);
  }
  const holgura = (hi - lo) * 0.12;
  lo -= holgura;
  hi += holgura;
  const crudo = (hi - lo) / 4;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * potencia).find((p) => p >= crudo) ?? crudo;
  const min = Math.floor(lo / paso) * paso;
  const max = Math.ceil(hi / paso) * paso;
  const marcas: number[] = [];
  for (let v = min; v <= max + paso / 2; v += paso) marcas.push(Math.round(v * 1000) / 1000);
  return { min, max, marcas };
}

export const decimalesEje = (rango: number) => (rango < 5 ? 1 : 0);
export const signo = (v: number, decimales: number) =>
  Math.abs(v) < 10 ** -decimales / 2 ? "sin cambio" : `${v > 0 ? "+" : "−"}${numero(Math.abs(v), decimales)} vs anterior`;
