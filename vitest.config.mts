import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitarios de la lógica pura de src/lib (sin red ni base de datos). Ver docs/pruebas.md.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` lanza fuera de un Server Component; en los tests no aplica.
      "server-only": fileURLToPath(new URL("./tests/unit/apoyo/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // Zona fija para que las fechas no dependan del equipo que corre los tests.
    env: { TZ: "UTC" },
  },
});
