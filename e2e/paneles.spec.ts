import { test, expect, type Page } from "@playwright/test";
import { SEED, usesLocalDatabase } from "./local-guard";

// Paneles de profesional y admin, contra la base local.

test.beforeEach(() => {
  test.skip(!usesLocalDatabase(), ".env.local no apunta a una base local");
});

async function login(page: Page, email: string) {
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(SEED.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

test("la profesional entra a su agenda y ve la modalidad de cada franja", async ({ page }) => {
  await login(page, SEED.lucia.email);
  await expect(page).toHaveURL(/\/profesional\/turnos/);
  await expect(page.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Horario semanal")).toBeVisible();
  await expect(page.getByLabel("Modalidad de la franja").first()).toBeVisible();
  await page.getByRole("link", { name: "Mi perfil" }).click();
  await expect(page).toHaveURL(/\/profesional\/perfil/);
});

test("el admin entra al Tablero y ve las estadísticas", async ({ page }) => {
  await login(page, SEED.admin);
  await expect(page).toHaveURL(/\/admin\/tablero/);
  await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();
  await expect(page.getByText("Profesionales activas", { exact: true })).toBeVisible();
  await expect(page.getByText("Reservas de pacientes por mes")).toBeVisible();
  await expect(page.getByText("Dónde está la red")).toBeVisible();
});

test("Rotación muestra la concentración, el empujón y los controles del buscador", async ({ page }) => {
  await login(page, SEED.admin);
  await expect(page).toHaveURL(/\/admin\/tablero/);
  await page.getByRole("navigation", { name: "Secciones del panel" }).getByRole("link", { name: "Rotación" }).click();
  await expect(page).toHaveURL(/\/admin\/rotacion/);
  await expect(page.getByText("Las 10 con más reservas")).toBeVisible();
  await expect(page.getByText("Cómo ordena el buscador")).toBeVisible();
  await expect(page.getByRole("slider").first()).toBeVisible();
  await expect(page.locator("table tbody tr").first()).toBeVisible();
});

test("el admin ve la lista de profesionales con sus acciones", async ({ page }) => {
  await login(page, SEED.admin);
  await expect(page).toHaveURL(/\/admin\/tablero/);
  await page
    .getByRole("navigation", { name: "Secciones del panel" })
    .getByRole("link", { name: "Profesionales", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/profesionales/);
  await expect(page.getByText("Nuevo profesional")).toBeVisible();
  const row = page.locator("tr", { hasText: SEED.lucia.name });
  await expect(row.getByText("Editar")).toBeVisible();
  await expect(row.getByText("Ver turnos")).toBeVisible();
});

test("una dirección que no existe muestra la página de no encontrada", async ({ page }) => {
  const res = await page.goto("/esto-no-existe");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
});

test("sin sesión, los paneles mandan al ingreso", async ({ page }) => {
  await page.goto("/admin/profesionales");
  await expect(page).toHaveURL(/\/auth\/login/);
});

test("la profesional carga un período de vacaciones y lo puede quitar", async ({ page }) => {
  // Fechas lejanas (dentro de ~10 meses) para no tocar los turnos que usan los otros tests.
  const iso = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  await login(page, SEED.lucia.email);
  await expect(page).toHaveURL(/\/profesional\/turnos/);
  await page.getByLabel("Desde").fill(iso(300));
  await page.getByLabel("Hasta (inclusive)").fill(iso(306));
  await page.getByLabel(/Motivo/).fill("Vacaciones e2e");
  await expect(page.getByText(/7 días\s+sin reservas/)).toBeVisible();
  await page.getByRole("button", { name: "Guardar período" }).click();
  await expect(page.getByText(/quedó sin reservas/)).toBeVisible();

  const row = page.locator("li", { hasText: "Vacaciones e2e" });
  await expect(row).toContainText("7 días");
  await row.getByRole("button", { name: "Quitar" }).click();
  await row.getByRole("button", { name: "Sí, quitar" }).click();
  await expect(page.locator("li", { hasText: "Vacaciones e2e" })).toHaveCount(0);
});
