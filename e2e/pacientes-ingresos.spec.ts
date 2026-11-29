import { test, expect, type Page } from "@playwright/test";
import { SEED, usesLocalDatabase } from "./local-guard";

// "Mis pacientes" y "Mis ingresos" del panel profesional, y el interruptor del admin.
// En serie: la prueba del interruptor apaga una sección y la vuelve a prender.
test.describe.configure({ mode: "serial" });

test.beforeEach(() => {
  test.skip(!usesLocalDatabase(), "No apunta a una base de prueba");
});

async function login(page: Page, email: string, next: string) {
  await page.goto(`/auth/login?next=${next}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(SEED.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(next));
}

const tabs = (page: Page) => page.getByRole("navigation", { name: "Secciones del panel" });

test("la profesional ve sus pacientes y anota algo que después borra", async ({ page }) => {
  const note = `Nota de prueba ${Date.now()}`;
  await login(page, SEED.lucia.email, "/profesional/pacientes");
  await expect(page.getByRole("heading", { name: "Mis pacientes" })).toBeVisible();
  await expect(tabs(page).getByRole("link", { name: "Pacientes" })).toBeVisible();
  await expect(tabs(page).getByRole("link", { name: "Ingresos" })).toBeVisible();

  const first = page.getByRole("button", { name: "Ver y anotar" }).first();
  await first.click();
  const box = page.getByPlaceholder(/Por ejemplo: prefiere turnos/);
  await box.fill(note);
  await page.getByRole("button", { name: "Guardar nota" }).click();
  // El texto escrito también está dentro de la caja: se espera a que se vacíe (nota guardada)
  // y se busca la nota ya en la lista, como párrafo.
  await expect(box).toHaveValue("");
  const saved = page.locator("li p", { hasText: note });
  await expect(saved).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await saved.locator("xpath=ancestor::li[1]").getByRole("button", { name: "Borrar" }).click();
  await expect(saved).toHaveCount(0);
});

test("la profesional ve sus ingresos mes a mes", async ({ page }) => {
  await login(page, SEED.lucia.email, "/profesional/ingresos");
  await expect(page.getByRole("heading", { name: "Mis ingresos" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mes a mes" })).toBeVisible();
  await expect(page.getByText(/hasta hoy/).first()).toBeVisible();
  await expect(page.getByText(/no reemplaza tu registro contable/)).toBeVisible();
});

test("si el admin apaga Mis pacientes, la profesional deja de verla", async ({ page, browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await login(admin, SEED.admin, "/admin/novedades");
  const sw = admin.getByRole("switch", { name: /Mis pacientes/ });
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");

  try {
    await login(page, SEED.lucia.email, "/profesional/pacientes");
    await expect(page.getByText("Esta sección no está disponible por ahora.")).toBeVisible();
    await expect(tabs(page).getByRole("link", { name: "Ingresos" })).toBeVisible();
    await expect(tabs(page).getByRole("link", { name: "Pacientes" })).toHaveCount(0);
  } finally {
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "true");
  }
});
