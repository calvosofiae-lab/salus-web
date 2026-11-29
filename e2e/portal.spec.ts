import { test, expect, type Page } from "@playwright/test";
import { SEED, usesLocalDatabase } from "./local-guard";

// Portal de novedades de las profesionales (/novedades) y su administración.

test.beforeEach(() => {
  test.skip(!usesLocalDatabase(), "No apunta a una base de prueba");
});

async function login(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(SEED.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

test("el link /novedades pide ingresar y vuelve al portal", async ({ page }) => {
  await page.goto("/novedades");
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
  await login(page, SEED.lucia.email);
  await expect(page).toHaveURL(/\/profesional\/novedades/);
  await expect(page.getByRole("heading", { name: /Hola, Lucía/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Paso a paso: cómo funciona" })).toBeVisible();
  await expect(page.getByText("Marcá la modalidad de tus franjas")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tu perfil hoy" })).toBeVisible();
});

test("un ?next= a otra dirección no se sigue", async ({ page }) => {
  await page.goto("/auth/login?next=//sitio-externo.com");
  await login(page, SEED.lucia.email);
  await expect(page).toHaveURL(/\/profesional\/turnos/);
});

test("la profesional deja un comentario y el admin lo responde", async ({ page, browser }) => {
  const stamp = Date.now();
  const message = `Comentario de prueba ${stamp}`;
  const reply = `Gracias, lo revisamos (${stamp}).`;
  await page.goto("/auth/login?next=/profesional/novedades");
  await login(page, SEED.lucia.email);
  await expect(page).toHaveURL(/\/profesional\/novedades/);
  await page.getByRole("radio", { name: "Algo no funciona" }).click();
  await expect(page.getByRole("heading", { name: /Hola, Lucía/ })).toBeVisible();
  await page.locator("#feedback-message").fill(message);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("¡Gracias! Lo recibimos.")).toBeVisible();
  await expect(page.getByText(message)).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/auth/login?next=/admin/novedades");
  await login(admin, SEED.admin);
  await expect(admin).toHaveURL(/\/admin\/novedades/);
  const row = admin.locator("div", { hasText: message }).filter({ has: admin.getByRole("button", { name: "Guardar respuesta" }) }).last();
  await row.getByPlaceholder("Respuesta (la ve la profesional en su portal)").fill(reply);
  await row.getByRole("button", { name: "Guardar respuesta" }).click();
  await expect(admin.locator("div", { hasText: message }).getByText("Leído").first()).toBeVisible();

  await page.reload();
  await expect(page.getByText(reply)).toBeVisible();
});

test("el admin publica una novedad y la profesional la ve", async ({ page, browser }) => {
  const title = `Novedad de prueba ${Date.now()}`;
  await page.goto("/auth/login?next=/admin/novedades");
  await login(page, SEED.admin);
  await expect(page).toHaveURL(/\/admin\/novedades/);
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Texto").fill("Texto de la novedad de prueba.");
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByText(title)).toBeVisible();

  const pro = await (await browser.newContext()).newPage();
  await pro.goto("/auth/login?next=/profesional/novedades");
  await login(pro, SEED.lucia.email);
  await expect(pro.getByText(title)).toBeVisible();

  // Limpieza: se borra para no acumular publicaciones de prueba.
  page.on("dialog", (d) => d.accept());
  // La tarjeta más interna que tiene el título y un botón Borrar es la de esta publicación.
  const card = page
    .locator("div", { has: page.getByText(title, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: "Borrar" }) })
    .last();
  await card.getByRole("button", { name: "Borrar" }).click();
  await expect(page.getByText(title)).toHaveCount(0);
});
