import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import { SEED, usesLocalDatabase } from "./local-guard";

// Espacio del equipo (/admin/equipo) y bajas del mes (/admin/reportes), contra la base local.

test.beforeEach(() => {
  test.skip(!usesLocalDatabase() || !!process.env.PLAYWRIGHT_BASE_URL, "Solo contra la base local");
});

async function login(page: Page, email: string, next: string) {
  await page.goto(`/auth/login?next=${next}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(SEED.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

// PNG de 1×1.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("una sube un tema con opciones y captura, la otra responde y anota", async ({ page, browser }) => {
  const title = `Tema de prueba ${Date.now()}`;
  await login(page, SEED.admin, "/admin/equipo");
  await expect(page.getByRole("heading", { name: "Equipo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Nuevo tema" }).click();
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Explicación").fill("Miren https://ejemplo.test/maqueta y elijan.");
  await page.getByLabel("Link (opcional)").fill("ejemplo.test/plan");
  await page.getByLabel("Hay que elegir entre opciones").check();
  await page.locator('input[type="file"]').setInputFiles([
    { name: "captura.png", mimeType: "image/png", buffer: PNG },
    { name: "virus.exe", mimeType: "application/octet-stream", buffer: PNG },
  ]);
  await expect(page.getByText("Solo se pueden subir imágenes o PDF")).toBeVisible();
  await page.getByRole("button", { name: "Subir tema" }).click();
  await expect(page).toHaveURL(/\/admin\/equipo\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("falta responder")).toBeVisible();
  const topicUrl = page.url();

  // La otra integrante llega por el link del mail, con el ingreso de por medio.
  const other = await (await browser.newContext()).newPage();
  await other.goto(topicUrl);
  await expect(other).toHaveURL(/\/auth\/login\?next=/);
  await other.getByLabel("Email").fill(SEED.team.email);
  await other.getByLabel("Contraseña").fill(SEED.password);
  await other.getByRole("button", { name: "Ingresar" }).click();
  await expect(other).toHaveURL(topicUrl);
  await expect(other.getByRole("link", { name: "ejemplo.test/plan" })).toHaveAttribute("href", "https://ejemplo.test/plan");
  await expect(other.getByRole("link", { name: "https://ejemplo.test/maqueta" })).toBeVisible();
  const image = other.getByRole("img", { name: "captura.png" });
  await expect(image).toBeVisible();
  // Se pide el archivo directo: `next start` bloquea mostrar imágenes http como las de la base local.
  const src = (await image.getAttribute("src"))!;
  const file = await other.request.get(src);
  expect(file.ok()).toBe(true);
  expect((await file.body()).equals(PNG)).toBe(true);
  // El archivo es privado: sin la firma temporal no se puede bajar.
  expect((await other.request.get(src.split("?")[0])).ok()).toBe(false);
  expect((await other.request.get(src.split("?")[0].replace("/sign/", "/public/"))).ok()).toBe(false);

  const row = other.getByRole("link", { name: new RegExp(title) });
  await expect(row.getByText("Falta tu respuesta")).toBeVisible();
  await other.getByRole("button", { name: "Opción B" }).click();
  await expect(other.getByRole("button", { name: "Opción B" })).toHaveAttribute("aria-pressed", "true");
  await expect(row.getByText("Falta tu respuesta")).toHaveCount(0);
  // Se puede cambiar de idea.
  await other.getByRole("button", { name: "Opción A" }).click();
  await expect(other.getByRole("button", { name: "Opción A" })).toHaveAttribute("aria-pressed", "true");
  await other.getByLabel("Nueva anotación").fill("Prefiero la A, con otro color.");
  await other.getByRole("button", { name: "Agregar anotación" }).click();
  await expect(other.getByRole("listitem").getByText("Prefiero la A, con otro color.")).toBeVisible();
  await expect(other.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await other.getByLabel("Estado").selectOption({ label: "Aprobado" });
  await expect(other.getByRole("article").getByText("Aprobado", { exact: true }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByText(SEED.team.name).first()).toBeVisible();
  await expect(page.getByRole("article").getByText("Opción A")).toBeVisible();
  await expect(page.getByText("Prefiero la A, con otro color.")).toBeVisible();

  // Limpieza: lo borra quien lo subió.
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Borrar tema" }).click();
  await expect(page).toHaveURL(/\/admin\/equipo$/);
  await expect(page.getByText(title)).toHaveCount(0);
});

test("una profesional no entra al espacio del equipo ni lee sus datos", async ({ page }) => {
  await login(page, SEED.lucia.email, "/profesional/turnos");
  await expect(page.getByText("Horario semanal")).toBeVisible();
  await page.goto("/admin/equipo");
  await expect(page).toHaveURL(/localhost:\d+\/profesional/);
});

test("Reportes muestra las bajas del mes con nombre y deja cargar la fecha", async ({ page }) => {
  const env = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  const read = (key: string) => new RegExp(`^${key}=(.*)$`, "m").exec(env)![1].trim();
  const db = createClient(read("NEXT_PUBLIC_SUPABASE_URL"), read("SUPABASE_SECRET_KEY"));
  const reset = () =>
    db.from("professional_deactivations").update({ deactivated_on: null }).eq("professional_id", SEED.inactive.id);
  await reset();

  await login(page, SEED.admin, "/admin/reportes");
  const report = page.getByRole("region", { name: "Bajas del mes" });
  await expect(report.getByText(/No (hubo|hay) bajas/)).toBeVisible();
  await report.getByText("1 inactiva de antes, sin fecha").click();
  await report.getByRole("button", { name: /Poner fecha de Laura/ }).click();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  await report.getByLabel(/Fecha de baja de Laura/).fill(today);
  await report.getByRole("button", { name: "Guardar" }).click();
  await expect(report.getByText(/1 baja en/)).toBeVisible();
  await expect(report.getByRole("listitem").filter({ hasText: "Laura" })).toContainText(
    today.split("-").reverse().join("/"),
  );
  await expect(report.locator('button[aria-pressed="true"]')).toContainText("1");
  await reset();
});
