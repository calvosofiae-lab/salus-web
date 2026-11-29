import { test, expect } from "@playwright/test";
import { SEED, usesLocalDatabase } from "./local-guard";

// Web pública con el diseño nuevo. Corre contra la base de prueba local con datos inventados
// (ver e2e/local-guard.ts).

test.beforeEach(() => {
  test.skip(!usesLocalDatabase(), ".env.local no apunta a una base local");
});

test.describe("Portada", () => {
  test("muestra la red completa, la vitrina y los contadores", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".urgent")).toContainText("SALUS no presta servicios de guardia");
    await expect(page.locator(".hero .lead")).toContainText(`${SEED.activeCount} psicólogas`);
    await expect(page.locator("#destacadas")).toContainText(SEED.lucia.name);
    await expect(page.locator("#profesionales .count")).toContainText(
      `${SEED.activeCount} profesionales`,
    );
    // La profesional inactiva no aparece.
    await expect(page.locator("#profesionales")).not.toContainText(SEED.inactive.name);
  });

  test("los filtros achican el listado y se pueden quitar", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Especialidad").selectOption("psiquiatra");
    const grid = page.locator("#profesionales .grid");
    await expect(grid).toContainText(SEED.martin.name);
    await expect(grid).not.toContainText(SEED.lucia.name);
    await page.locator(".active-filters .af").first().click();
    await expect(page.locator("#profesionales .count")).toContainText(
      `${SEED.activeCount} profesionales`,
    );
  });

  test("filtra por género", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Género de la profesional").selectOption("hombre");
    const grid = page.locator("#profesionales .grid");
    await expect(grid).toContainText(SEED.martin.name);
    await expect(grid).not.toContainText(SEED.lucia.name);
  });

  test("el buscador de texto encuentra por enfoque", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Buscar por nombre o enfoque").fill("gestalt");
    await expect(page.locator("#profesionales .grid article")).toHaveCount(1);
  });

  test("las tarjetas muestran próximos turnos y llevan a la ficha", async ({ page }) => {
    await page.goto("/");
    const card = page.locator("#profesionales article", { hasText: SEED.lucia.name });
    await expect(card.locator(".nslots .ns").first()).toBeVisible();
    await card.locator("h3").click();
    await expect(page).toHaveURL(new RegExp(`/profesionales/${SEED.lucia.id}`));
  });

  test("Turnos disponibles lista horarios de la red", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Turnos disponibles" }).click();
    await expect(page.locator(".arow").first()).toBeVisible();
    await page.locator(".modtabs").getByRole("button", { name: "Presencial" }).click();
    // Presencial pide primero la ciudad: no se mezclan turnos de lugares distintos.
    await expect(page.locator(".arow")).toHaveCount(0);
    const place = page.getByLabel("¿En qué ciudad querés ir a consulta?");
    await place.selectOption("CABA|CABA");
    await expect(page.locator(".arow").first()).toBeVisible();
    for (const t of await page.locator(".arow .nm small").allTextContents()) expect(t).toContain("CABA");
    await place.selectOption("Santa Fe|Rosario");
    await expect(page.locator(".arow").first()).toBeVisible();
    for (const t of await page.locator(".arow .nm small").allTextContents()) expect(t).toContain("Rosario");
  });

  test("el test de elegir pregunta la ciudad y solo sugiere a quien puede atender", async ({
    page,
  }) => {
    await page.goto("/");
    const matcher = page.locator(".matcher");
    await matcher.getByRole("button", { name: /^Presencial/ }).click();
    // Presencial pide la ciudad: no recomienda consultorios de otro lado.
    await matcher.getByLabel("Ciudad").selectOption("CABA|CABA");
    await matcher.getByRole("button", { name: "Seguir" }).click();
    await matcher.getByRole("button", { name: /No sé, recomendame/ }).click();
    await matcher.getByRole("button", { name: /Sí, de mi prepaga/ }).click();
    const results = matcher.locator(".res");
    await expect(results.first()).toBeVisible();
    for (const text of await results.allTextContents()) {
      expect(text).toContain("CABA");
      expect(text).toMatch(/\d+%coincide/);
    }
  });

  test("el test de elegir en virtual no pregunta la ciudad", async ({ page }) => {
    await page.goto("/");
    const matcher = page.locator(".matcher");
    await matcher.getByRole("button", { name: /^Virtual/ }).click();
    await expect(matcher.getByRole("heading", { name: "¿Qué tipo de espacio buscás?" })).toBeVisible();
    await matcher.getByRole("button", { name: /No sé, recomendame/ }).click();
    await matcher.getByRole("button", { name: /No, particular/ }).click();
    await expect(matcher.locator(".res")).toHaveCount(3);
  });

  test("el pie tiene los términos y los teléfonos de emergencia", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("footer a[href='/terminos-salus.pdf']")).toBeVisible();
    await expect(page.locator("footer a[href='tel:107']")).toBeVisible();
  });
});

test.describe("Ficha", () => {
  test("una profesional inactiva no se muestra", async ({ page }) => {
    // La ficha se resuelve dentro de un Suspense: Next.js ya mandó la respuesta (200) cuando
    // descubre que no existe, así que se verifica la página "no encontrada" y no el código.
    await page.goto(`/profesionales/${SEED.inactive.id}`);
    await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
    await expect(page.locator(".bk")).toHaveCount(0);
  });

  test("muestra los datos, las reseñas y los contactos", async ({ page }) => {
    await page.goto(`/profesionales/${SEED.lucia.id}`);
    await expect(page.getByRole("heading", { name: SEED.lucia.name })).toBeVisible();
    await expect(page.getByText("Matrícula verificada")).toBeVisible();
    await expect(page.getByText("Experiencias de pacientes")).toBeVisible();
    await expect(page.getByRole("link", { name: "Escribir por WhatsApp" })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\//,
    );
  });

  test("reserva un turno presencial de punta a punta", async ({ page }) => {
    await page.goto(`/profesionales/${SEED.lucia.id}`);
    await page.locator(".bk-opt.p").click();
    await page.locator(".bk-slots button").first().click();
    await expect(page.locator(".bk h5")).toHaveText("Tus datos");

    const form = page.locator(".bk-form");
    await form.getByLabel("Nombre").fill("Paciente");
    await form.getByLabel("Apellido").fill("De Prueba");
    // Mail distinto en cada corrida: la base frena más de 3 reservas por mail en 24 horas.
    await form.getByLabel("Email").fill(`e2e.${Date.now()}@salus.test`);
    await form.getByLabel("Código de área, sin el 0").fill("341");
    // Número distinto en cada corrida: la base también frena más de 3 reservas por WhatsApp.
    await form.getByLabel("Número").fill(`4${String(Date.now()).slice(-6)}`);

    const confirm = form.getByRole("button", { name: "Confirmar reserva" });
    await expect(confirm).toBeDisabled();
    await form.locator("input[type=checkbox]").check();
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText("¡Listo, tu turno quedó reservado!")).toBeVisible();
    await expect(page.locator(".bk-sum")).toContainText("Presencial");
    await expect(page.getByRole("link", { name: "Agregar a Google Calendar" })).toBeVisible();
    // La confirmación ya no vuelve sola al inicio (antes lo hacía a los 10 segundos).
    await page.waitForTimeout(11_000);
    await expect(page).toHaveURL(new RegExp(`/profesionales/${SEED.lucia.id}`));
  });

  test("desde un horario de la portada llega con el turno ya elegido", async ({ page }) => {
    await page.goto("/");
    const card = page.locator("#profesionales article", { hasText: SEED.martin.name });
    await card.locator(".nslots .ns").first().click();
    await expect(page.locator(".bk h5")).toHaveText("Tus datos");
  });

  test("un horario virtual o presencial pide elegir la modalidad antes de los datos", async ({
    page,
  }) => {
    // Sofía Demo atiende de las dos formas y sus franjas son "ambas" (seed).
    await page.goto("/");
    const card = page.locator("#profesionales article", { hasText: "Sofía Demo" });
    const chip = card.locator(".nslots .ns").first();
    const label = (await chip.textContent())?.split("·")[1]?.trim() ?? "";
    await chip.click();
    await expect(page.locator(".bk h5")).toHaveText("¿Cómo querés la sesión?");
    await page.locator(".bk-opt.v").click();
    await expect(page.locator(".bk h5")).toHaveText("Tus datos");
    await expect(page.locator(".bk-sum")).toContainText("Virtual");
    await expect(page.locator(".bk-sum")).toContainText(label);
  });

  test("el WhatsApp del paciente se valida por país", async ({ page }) => {
    await page.goto(`/profesionales/${SEED.martin.id}`);
    await page.locator(".bk-slots button").first().click();
    const form = page.locator(".bk-form");
    await form.getByLabel("Nombre").fill("Paciente");
    await form.getByLabel("Apellido").fill("De Prueba");
    await form.getByLabel("Email").fill("valida@salus.test");
    await form.getByLabel("Código de área, sin el 0").fill("0341");
    // Se le saca el 0 al código de área.
    await expect(form.getByLabel("Código de área, sin el 0")).toHaveValue("341");
    await form.getByLabel("Número").fill("12");
    await form.locator("input[type=checkbox]").check();
    await expect(form.getByRole("button", { name: "Confirmar reserva" })).toBeDisabled();
  });
});
