/** Minúsculas y sin tildes, para buscar: "Bíceps" coincide con "biceps". */
export const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Un uuid de la base: se valida antes de consultar para que un id mal escrito no llegue a Postgres. */
export const esId = (valor: unknown): valor is string => typeof valor === "string" && /^[0-9a-f-]{36}$/i.test(valor);
