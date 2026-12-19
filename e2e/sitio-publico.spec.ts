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
    // Dirección con nombre + los 8 primeros caracteres del id (features/site/lib/profileUrl.ts).
    await expect(page).toHaveURL(/\/profesionales\/lucia-prueba-10000000$/);
  });

  test("ninguna tarjeta lleva la etiqueta de nueva", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#profesionales article").first()).toBeVisible();
    await expect(page.getByText(/nuev[ao] en salus/i)).toHaveCount(0);
  });

  test("las fotos de las destacadas miden lo mismo aunque tengan otra forma", async ({ page }) => {
    await page.goto("/");
    const photos = page.locator("#destacadas .ph");
    await expect(photos.nth(1)).toBeVisible();
    // Una foto vertical y una apaisada: antes cada una estiraba su recuadro.
    const sizes = await photos.evaluateAll(async (boxes) => {
      const shapes = ["300x600", "600x300"];
      await Promise.all(
        boxes.slice(0, 2).map((box, i) => {
          const [w, h] = shapes[i].split("x");
          const img = box.querySelector("img")!;
          img.loading = "eager";
          img.src = `data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"/>`,
          )}`;
          return img.decode();
        }),
      );
      return boxes.slice(0, 2).map((b) => [b.clientWidth, b.clientHeight]);
    });
    expect(sizes[0]).toEqual(sizes[1]);
  });

  test("las destacadas se mueven solas y se frenan solo mientras el mouse está encima", async ({ page }) => {
    // En una pantalla angosta siempre hay más tarjetas de las que entran.
    await page.setViewportSize({ width: 700, height: 900 });
    await page.goto("/");
    const row = page.locator("#destacadas .vit-row");
    // La portada llega por partes: reintenta hasta que esté la fila definitiva.
    await expect(() => row.scrollIntoViewIfNeeded({ timeout: 2000 })).toPass();
    const position = () => row.evaluate((el) => el.scrollLeft);
    await expect.poll(position).toBeGreaterThan(15);
    await row.hover();
    await page.waitForTimeout(200);
    const stopped = await position();
    await page.waitForTimeout(3000);
    expect(Math.abs((await position()) - stopped)).toBeLessThan(2);
    // Al sacar el mouse espera 2 segundos y sigue sola.
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1500);
    expect(Math.abs((await position()) - stopped)).toBeLessThan(2);
    await page.waitForTimeout(2500);
    expect(Math.abs((await position()) - stopped)).toBeGreaterThan(8);
  });

  test("en el celular las destacadas quedan quietas mientras se mantiene apretado", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto("/");
    const row = page.locator("#destacadas .vit-row");
    // La portada llega por partes: reintenta hasta que esté la fila definitiva.
    await expect(() => row.scrollIntoViewIfNeeded({ timeout: 2000 })).toPass();
    const position = () => row.evaluate((el) => el.scrollLeft);
    await expect.poll(position).toBeGreaterThan(15);
    const box = (await row.boundingBox())!;
    const finger = await context.newCDPSession(page);
    const point = { x: box.x + 120, y: box.y + 120 };
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await page.waitForTimeout(800); // el imán termina de alinear la tarjeta
    const held = await position();
    await page.waitForTimeout(3000);
    expect(Math.abs((await position()) - held)).toBeLessThan(2);
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(1500);
    expect(Math.abs((await position()) - held)).toBeLessThan(2);
    await page.waitForTimeout(2500);
    expect(Math.abs((await position()) - held)).toBeGreaterThan(8);
    // Soltar no abre el perfil; un toque corto sí.
    await expect(page).toHaveURL(/\/$/);
    await page.touchscreen.tap(point.x, point.y);
    await expect(page).toHaveURL(/\/profesionales\//);
    await context.close();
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
    await expect(page.getByText("Lo que cuentan sus pacientes")).toBeVisible();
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
    // Entró por la dirección vieja: queda la de nombre (ver ProfilePage) y no vuelve a la vieja.
    await expect(page).toHaveURL(/\/profesionales\/lucia-prueba-10000000$/);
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

// Direcciones con nombre, títulos por ficha y archivos para buscadores (Google, WhatsApp).
test.describe("Direcciones y buscadores", () => {
  test("la dirección vieja con el id sigue andando y pasa a mostrar la de nombre", async ({ page }) => {
    await page.goto(`/profesionales/${SEED.lucia.id}?fecha=2026-12-31#reservar`);
    await expect(page.getByRole("heading", { name: SEED.lucia.name })).toBeVisible();
    await expect(page).toHaveURL(/\/profesionales\/lucia-prueba-10000000\?fecha=2026-12-31#reservar$/);
  });

  test("con ids que empiezan igual, el nombre elige la ficha correcta", async ({ page }) => {
    // En la base de prueba todos los ids empiezan con 10000000: el nombre desempata.
    await page.goto("/profesionales/martin-prueba-10000000");
    await expect(page.getByRole("heading", { name: SEED.martin.name })).toBeVisible();
    await page.goto("/profesionales/nadie-10000000");
    await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
  });

  test("cada ficha tiene su título, descripción, imagen y dirección oficial", async ({ page, request }) => {
    await page.goto("/profesionales/lucia-prueba-10000000");
    await expect(page).toHaveTitle(/^Lucía Prueba · Psicóloga .* \| SALUS$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /M\.N\. 11111/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/profesionales\/lucia-prueba-10000000$/,
    );
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    const image = await request.get(new URL(og!).pathname);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    const ld = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}",
    );
    expect(ld["@type"]).toBe("ProfilePage");
    expect(ld.mainEntity.name).toBe(SEED.lucia.name);
  });

  test("sitemap con las fichas activas y robots que deja afuera los paneles", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/profesionales/lucia-prueba-10000000</loc>");
    expect(sitemap).not.toContain(`/profesionales/${SEED.inactive.name.toLowerCase()}`);
    expect(sitemap.match(/\/profesionales\//g)?.length).toBe(SEED.activeCount);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /profesional/");
    expect(robots).toContain("Sitemap:");
  });
});
