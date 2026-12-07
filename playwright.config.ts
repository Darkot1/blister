import { defineConfig, devices } from "@playwright/test";

/*
  E2E con Playwright. Ver docs/pruebas.md.

  - smoke: SOLO LECTURA. Abre páginas públicas (/, /e/<slug>, /ingresar) en el servidor que ya
    esté corriendo (E2E_BASE_URL, por defecto http://localhost:3000). No escribe nada.
  - flujo: el flujo completo del MVP (crea alumno, rutina, cita, sesión, medición…). ESCRIBE en la
    base, así que solo corre contra un Supabase local o de pruebas: levanta su propio `next dev`
    con NEXT_PUBLIC_SUPABASE_URL/KEY = E2E_SUPABASE_URL/E2E_SUPABASE_KEY y se niega a arrancar si
    esa URL es la de producción. Sin E2E_SUPABASE_URL el proyecto se omite.
*/

const PRODUCCION = "xxhynsflkytaielhtnpn";
const supabaseE2E = process.env.E2E_SUPABASE_URL;

if (supabaseE2E?.includes(PRODUCCION)) {
  throw new Error("E2E_SUPABASE_URL apunta al proyecto de producción: el flujo E2E escribe datos. Usa `supabase start`.");
}

const PUERTO_FLUJO = Number(process.env.E2E_PUERTO ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { trace: "retain-on-failure", locale: "es-CO", timezoneId: "America/Bogota" },
  projects: [
    {
      name: "smoke",
      testMatch: /smoke\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000" },
    },
    ...(supabaseE2E
      ? [
          {
            name: "flujo",
            testMatch: /flujo-mvp\.spec\.ts/,
            use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PUERTO_FLUJO}` },
          },
        ]
      : []),
  ],
  // Solo para el flujo: un servidor propio apuntando a la base de pruebas (las variables del
  // proceso tienen prioridad sobre .env.local). Detén antes tu `next dev` del mismo directorio.
  webServer: supabaseE2E
    ? {
        command: `npx next dev --port ${PUERTO_FLUJO}`,
        url: `http://localhost:${PUERTO_FLUJO}/ingresar`,
        reuseExistingServer: false,
        timeout: 180_000,
        env: {
          NEXT_PUBLIC_SUPABASE_URL: supabaseE2E,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.E2E_SUPABASE_KEY ?? "",
          FORMULARIO_SECRETO: process.env.E2E_FORMULARIO_SECRETO ?? "",
        },
      }
    : undefined,
});
