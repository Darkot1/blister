import { expect, test, type Page } from "@playwright/test";

/*
  Flujo completo del MVP ("Definition of Done" de docs/hoja-de-ruta.md):
  iniciar sesión → crear alumno → completar perfil → definir objetivo → elegir músculos → ver
  ejercicios sugeridos → crear rutina → configurar series/reps/peso → guardar → asignarla →
  programar sesión → verla en el calendario → registrar resultados → historial → medición → progreso.

  ESCRIBE DATOS. Solo corre con el proyecto "flujo" de playwright.config.ts, que levanta su propio
  `next dev` contra E2E_SUPABASE_URL (local o de pruebas; la de producción se rechaza).
  Necesita un usuario de esa base: E2E_CORREO y E2E_CLAVE (ver docs/pruebas.md).

  Aún no se ha ejecutado contra un Supabase local (no había Docker al escribirlo): si un selector no
  coincide con la UI, ajústalo aquí. Los pasos usan los nombres de campo y textos actuales de la app.
*/

const CORREO = process.env.E2E_CORREO;
const CLAVE = process.env.E2E_CLAVE;
const SELLO = Date.now().toString(36);
const ALUMNO = { nombres: `E2E ${SELLO}`, apellidos: "Prueba" };
const RUTINA = `Rutina E2E ${SELLO}`;

test.describe.configure({ mode: "serial" });
test.skip(!CORREO || !CLAVE, "Faltan E2E_CORREO y E2E_CLAVE (usuario de la base de pruebas).");

async function ingresar(page: Page) {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill(CORREO!);
  await page.getByLabel("Contraseña").fill(CLAVE!);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/ingresar/);
}

test("flujo del MVP de punta a punta", async ({ page }) => {
  test.setTimeout(240_000);
  let alumnoUrl = "";

  await test.step("iniciar sesión", async () => {
    await ingresar(page);
  });

  await test.step("crear alumno con perfil y objetivo", async () => {
    await page.goto("/alumnos/nuevo");
    await page.locator('[name="nombres"]').fill(ALUMNO.nombres);
    await page.locator('[name="apellidos"]').fill(ALUMNO.apellidos);
    await page.locator('[name="fecha_nacimiento"]').fill("1995-04-12");
    await page.locator('[name="telefono"]').fill("3001234567");
    await page.locator('[name="correo"]').fill(`e2e-${SELLO}@prueba.test`);
    await page.locator('[name="objetivo_tipo"]').selectOption("hipertrofia");
    await page.locator('[name="objetivo_nombre"]').fill("Ganar 3 kg de masa muscular");
    await page.getByRole("button", { name: "Crear alumno" }).click();
    await expect(page).toHaveURL(/\/alumnos\/[0-9a-f-]{36}/);
    await expect(page.getByText(ALUMNO.nombres).first()).toBeVisible();
    alumnoUrl = page.url();
  });

  await test.step("crear rutina: elegir músculos, ver sugeridos, configurar y guardar", async () => {
    await page.goto("/entrenamiento/rutinas/nueva");
    await page.getByPlaceholder("Ej.: Torso-pierna, 4 días").fill(RUTINA);
    // Elegir un músculo en el mapa corporal → el catálogo sugiere ejercicios que lo trabajan.
    await page.locator('[data-musculo="pectoral_esternal"]').first().click();
    const elegidos = page.getByLabel("Músculos elegidos");
    await expect(elegidos).toBeVisible();
    const anadir = page.getByRole("button", { name: "Añadir" });
    await expect(anadir.first()).toBeVisible();
    await anadir.first().click();
    // Series / repeticiones / peso de la primera fila.
    await page.getByPlaceholder("8-12").first().fill("10");
    await page.getByRole("button", { name: /^Guardar/ }).first().click();
    await expect(page.getByText(RUTINA).first()).toBeVisible();
  });

  await test.step("asignar la rutina al alumno (plan activo)", async () => {
    await page.getByRole("button", { name: /Asignar/ }).first().click();
    await page.getByRole("dialog").getByRole("combobox").first().selectOption({ label: `${ALUMNO.nombres} ${ALUMNO.apellidos}` });
    await page.getByRole("button", { name: "Asignar rutina" }).click();
    await page.goto(alumnoUrl);
    await expect(page.getByText(RUTINA).first()).toBeVisible();
  });

  await test.step("programar una sesión y verla en el calendario", async () => {
    await page.goto("/calendario");
    await page.getByRole("button", { name: /Agendar|Nueva cita/ }).first().click();
    const dialogo = page.getByRole("dialog");
    await dialogo.locator('[name="alumno_id"]').selectOption({ label: `${ALUMNO.nombres} ${ALUMNO.apellidos}` });
    await dialogo.locator('[name="hora"]').fill("07:00");
    await dialogo.getByRole("button", { name: "Agendar" }).click();
    await expect(page.getByText(ALUMNO.nombres).first()).toBeVisible();
  });

  await test.step("registrar resultados de la sesión", async () => {
    await page.goto("/sesiones?vista=empezar");
    const fila = page.locator("li, tr, article").filter({ hasText: ALUMNO.nombres }).first();
    await fila.getByRole("button", { name: "Empezar ahora" }).click();
    await expect(page).toHaveURL(/\/sesiones\/[0-9a-f-]{36}/);
    const peso = page.locator('input[name*="peso"], input[aria-label*="Peso"]').first();
    await peso.fill("40");
    const reps = page.locator('input[name*="repeticiones"], input[aria-label*="Repeticiones"]').first();
    await reps.fill("10");
    await page.getByRole("button", { name: "Terminar sesión" }).click();
    // Al terminar, la app vuelve a la lista de sesiones.
    await expect(page).toHaveURL(/\/sesiones$/);
  });

  await test.step("consultar el historial en el perfil", async () => {
    await page.goto(alumnoUrl);
    await expect(page.getByText(/sesi[oó]n/i).first()).toBeVisible();
  });

  await test.step("registrar una medición", async () => {
    await page.goto(alumnoUrl);
    await page.locator('[name="peso_kg"]').fill("72,5");
    await page.locator('[name="cintura_cm"]').fill("80");
    await page.getByRole("button", { name: "Guardar medición" }).click();
    await expect(page.getByText(/72[,.]5/).first()).toBeVisible();
  });

  await test.step("ver el progreso", async () => {
    const id = alumnoUrl.match(/[0-9a-f-]{36}/)![0];
    await page.goto(`/progreso?alumno=${id}`);
    await expect(page.getByText(ALUMNO.nombres).first()).toBeVisible();
    await expect(page.getByText(/72[,.]5/).first()).toBeVisible();
  });
});
