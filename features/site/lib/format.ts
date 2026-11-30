import type { SitePro, SiteSlot } from "@/features/site/types";

const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DOW_LONG = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const isMale = (p: Pick<SitePro, "gender">) => p.gender === "hombre";

/** Psiquiatra, Psicólogo o Psicóloga. */
export function proTitle(p: Pick<SitePro, "profession" | "gender">): string {
  if (p.profession === "psiquiatra") return "Psiquiatra";
  return isMale(p) ? "Psicólogo" : "Psicóloga";
}

/** "él" o "ella", para "Sobre ella" o "¿Es tu primera consulta con él?". */
export const pronoun = (p: Pick<SitePro, "gender">) => (isMale(p) ? "él" : "ella");

export function formatFee(fee: number | null): string {
  return fee == null ? "" : "$" + fee.toLocaleString("es-AR");
}

export const attendsInPerson = (p: Pick<SitePro, "modality">) => p.modality.includes("presencial");
export const attendsOnline = (p: Pick<SitePro, "modality">) => p.modality.includes("virtual");

/** "Rosario, Santa Fe", "CABA" o "" si no cargó lugar. */
export function placeOf(p: Pick<SitePro, "city" | "province">): string {
  if (!p.city && !p.province) return "";
  if (!p.city || p.city === p.province) return p.province ?? "";
  return p.province ? `${p.city}, ${p.province}` : p.city;
}

/** Ciudad donde atiende ("Rosario"); si no cargó ciudad, la provincia ("CABA"). */
export function cityOf(p: Pick<SitePro, "city" | "province">): string {
  const city = p.city?.trim();
  if (city && city !== p.province && city !== "General") return city;
  return p.province ?? "";
}

/** Clave única de lugar: dos ciudades con el mismo nombre en provincias distintas no se mezclan. */
export const placeKey = (p: Pick<SitePro, "city" | "province">) => `${p.province ?? ""}|${cityOf(p)}`;

export type CityGroup = { province: string; cities: { key: string; name: string; count: number }[] };

/** Ciudades agrupadas por provincia, con cuántas profesionales hay en cada una. */
export function citiesByProvince(pros: Pick<SitePro, "id" | "city" | "province">[]): CityGroup[] {
  const byProvince = new Map<string, Map<string, { name: string; ids: Set<string> }>>();
  for (const p of pros) {
    if (!p.province) continue;
    const cities = byProvince.get(p.province) ?? new Map();
    const key = placeKey(p);
    const entry = cities.get(key) ?? { name: cityOf(p), ids: new Set<string>() };
    entry.ids.add(p.id);
    cities.set(key, entry);
    byProvince.set(p.province, cities);
  }
  return [...byProvince.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "es"))
    .map(([province, cities]) => ({
      province,
      cities: [...cities.entries()]
        .map(([key, c]) => ({ key, name: c.name, count: c.ids.size }))
        .sort((a, b) => a.name.localeCompare(b.name, "es")),
    }));
}

/** Obra social o factura para reintegro. */
export function hasCoverage(p: Pick<SitePro, "coverage" | "insurances">): boolean {
  return p.coverage.includes("obra_social") || p.insurances.some((i) => /reintegro/i.test(i));
}

/** "Destacada del mes", "Destacado" o "" (se basa en el destacado del mes y en premium). */
export function featuredLabel(p: Pick<SitePro, "gender" | "isPremium" | "isFeaturedOfMonth">): string {
  if (p.isFeaturedOfMonth) return isMale(p) ? "Destacado del mes" : "Destacada del mes";
  if (p.isPremium) return isMale(p) ? "Destacado" : "Destacada";
  return "";
}

export const isFeatured = (p: Pick<SitePro, "isPremium" | "isFeaturedOfMonth">) =>
  p.isPremium || p.isFeaturedOfMonth;

function parseIso(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "Lun 30" */
export function dayShort(date: string): string {
  const d = parseIso(date);
  return `${DOW[d.getDay()]} ${d.getDate()}`;
}

/** Como dayShort, pero suma el mes cuando la fecha está a más de dos semanas ("Lun 18 ene"). */
export function dayShortWithMonth(date: string): string {
  const d = parseIso(date);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const far = (d.getTime() - today.getTime()) / 86_400_000 > 13;
  return far ? `${dayShort(date)} ${MONTHS[d.getMonth()].slice(0, 3)}` : dayShort(date);
}

export function dayParts(date: string): { dow: string; day: number } {
  const d = parseIso(date);
  return { dow: DOW[d.getDay()], day: d.getDate() };
}

/** "lunes 30 de noviembre" */
export function dayLong(date: string): string {
  const d = parseIso(date);
  return `${DOW_LONG[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export const hourOf = (time: string) => parseInt(time, 10);

/** La modalidad con la que se muestra un horario: si la franja admite las dos, se toma la elegida. */
export function slotMode(slot: SiteSlot): "virtual" | "presencial" | "ambas" {
  return slot.modality;
}

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Orientaciones: la base dice "Gestalt" y la maqueta "Gestáltica". Se muestra como en la maqueta.
export function orientationLabel(o: string): string {
  return o === "Gestalt" ? "Gestáltica" : o;
}
