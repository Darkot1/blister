import { numero } from "@/lib/formato";

/** "+1,2" / "−0,8" / "0": el signo dice la dirección; si es bueno o malo depende del objetivo, así que sin color. */
export const conSigno = (v: number, decimales = 1) => (Math.abs(v) < 0.05 ? "0" : `${v > 0 ? "+" : "−"}${numero(Math.abs(v), decimales)}`);
