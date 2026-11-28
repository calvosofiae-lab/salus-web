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

test("el admin ve la lista de profesionales con sus acciones", async ({ page }) => {
  await login(page, SEED.admin);
  await expect(page).toHaveURL(/\/admin\/profesionales/);
  await expect(page.getByText("Nuevo profesional")).toBeVisible();
  const row = page.locator("tr", { hasText: SEED.lucia.name });
  await expect(row.getByText("Editar")).toBeVisible();
  await expect(row.getByText("Ver turnos")).toBeVisible();
  await page.getByRole("link", { name: "Reportes" }).click();
  await expect(page).toHaveURL(/\/admin\/reportes/);
});

test("sin sesión, los paneles mandan al ingreso", async ({ page }) => {
  await page.goto("/admin/profesionales");
  await expect(page).toHaveURL(/\/auth\/login/);
});
