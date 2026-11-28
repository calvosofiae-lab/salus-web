import { defineConfig, devices } from "@playwright/test";

// Tests de la web pública y los paneles (e2e/). Reservan turnos y entran a los paneles, así que
// solo corren si .env.local apunta a una base local con datos inventados (e2e/local-guard.ts).
// Para correrlos: `npx playwright test --project=chromium`. Los otros motores sirven para
// comparar navegadores (WebKit es el de iOS) y hay que instalarlos con `npx playwright install`.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Usa el Google Chrome instalado en la compu, sin descargar navegadores de Playwright.
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    // Emulación de viewport/UA de iPhone sobre el motor WebKit: es lo más cercano a Safari de
    // iOS que Playwright puede correr, pero sigue sin ser el navegador real de iOS.
    { name: "Mobile Safari (iPhone 13)", use: { ...devices["iPhone 13"] } },
    { name: "Mobile Chrome (Pixel 7)", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run dev -- -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
