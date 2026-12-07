import { expect, test } from "@playwright/test";

/*
  Smoke de SOLO LECTURA: abre páginas públicas y no envía ningún formulario.
  Se puede correr contra el `next dev` local aunque apunte a la base real.
  E2E_SLUG_PUBLICO: slug de una página pública encendida (por defecto u-blisteradmin).
*/

const SLUG = process.env.E2E_SLUG_PUBLICO ?? "u-blisteradmin";

test.describe("páginas públicas (solo lectura)", () => {
  test("la portada carga con su titular y el acceso", async ({ page }) => {
    const respuesta = await page.goto("/");
    expect(respuesta?.status()).toBeLessThan(400);
    await expect(page).toHaveTitle(/Blister Fitness/);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator('a[href*="/ingresar"]').first()).toBeAttached();
  });

  test("la página pública del entrenador carga con su formulario", async ({ page }) => {
    const respuesta = await page.goto(`/e/${SLUG}`);
    expect(respuesta?.status()).toBeLessThan(400);
    await expect(page).toHaveTitle(/Blister Fitness/);
    await expect(page).not.toHaveTitle(/no disponible/i);
    await expect(page.locator("h1").first()).toBeVisible();
    // El formulario existe, pero NO se envía: el smoke no escribe nada.
    await expect(page.locator("form").first()).toBeAttached();
  });

  test("un slug inexistente muestra 'Página no disponible'", async ({ page }) => {
    await page.goto("/e/no-existe-e2e-smoke");
    await expect(page).toHaveTitle(/no disponible/i);
  });

  test("ingresar muestra correo y contraseña", async ({ page }) => {
    const respuesta = await page.goto("/ingresar");
    expect(respuesta?.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1, name: "Ingresar" })).toBeVisible();
    await expect(page.getByLabel("Correo")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
  });

  test("una ruta privada sin sesión lleva a ingresar y recuerda a dónde iba", async ({ page }) => {
    await page.goto("/alumnos");
    await expect(page).toHaveURL(/\/ingresar\?siguiente=%2Falumnos/);
  });
});
