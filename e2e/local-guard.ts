import { readFileSync } from "node:fs";
import { join } from "node:path";

// Sitios que usan la base de pruebas en la nube (datos inventados, sin mails).
const TEST_SITES = ["salus-web-testing.vercel.app"];

// Los tests reservan turnos y entran a los paneles: solo pueden correr contra una base de
// prueba con datos inventados. Corren si PLAYWRIGHT_BASE_URL es el sitio de testing, o si se
// prueba en localhost y .env.local apunta a una base local. En cualquier otro caso se saltean.
export function usesLocalDatabase(): boolean {
  const base = process.env.PLAYWRIGHT_BASE_URL;
  if (base) {
    try {
      return TEST_SITES.includes(new URL(base).hostname);
    } catch {
      return false;
    }
  }
  try {
    const env = readFileSync(join(process.cwd(), ".env.local"), "utf8");
    const url = /^NEXT_PUBLIC_SUPABASE_URL=(.*)$/m.exec(env)?.[1]?.trim() ?? "";
    const host = new URL(url).hostname;
    return host === "127.0.0.1" || host === "localhost";
  } catch {
    return false;
  }
}

// Datos inventados de la base de prueba (seed.sql).
export const SEED = {
  password: "Prueba-Salus-1",
  admin: "admin@salus.test",
  team: { email: "equipo@salus.test", name: "Vera Equipo" },
  lucia: {
    email: "lucia@salus.test",
    id: "10000000-0000-0000-0000-000000000001",
    name: "Lucía Prueba",
  },
  martin: { id: "10000000-0000-0000-0000-000000000002", name: "Martín Prueba" },
  inactive: { id: "10000000-0000-0000-0000-000000000008", name: "Laura" },
  activeCount: 9,
};
