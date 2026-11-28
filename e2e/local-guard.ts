import { readFileSync } from "node:fs";
import { join } from "node:path";

// Los tests reservan turnos y entran a los paneles: solo pueden correr contra una base local
// (la de prueba, con datos inventados). Si .env.local apunta a otra base, se saltean.
export function usesLocalDatabase(): boolean {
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
  lucia: {
    email: "lucia@salus.test",
    id: "10000000-0000-0000-0000-000000000001",
    name: "Lucía Prueba",
  },
  martin: { id: "10000000-0000-0000-0000-000000000002", name: "Martín Prueba" },
  inactive: { id: "10000000-0000-0000-0000-000000000008", name: "Laura" },
  activeCount: 9,
};
