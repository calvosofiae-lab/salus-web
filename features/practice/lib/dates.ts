import { todayIso } from "@/features/appointments/lib/date";
import { normalizeText } from "@/features/site/lib/format";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_LONG = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** Hoy en Argentina, "2026-11-29". */
export const isoToday = todayIso;
export const normalize = normalizeText;

/** "2026-11-04" → "4 nov" (con el año si no es el actual). */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const sameYear = String(y) === isoToday().slice(0, 4);
  return `${d} ${MONTHS[m - 1]}${sameYear ? "" : ` ${y}`}`;
}

/** Fecha y hora de una nota, en hora local del navegador. */
export function fmtDateTime(isoTs: string): string {
  return new Date(isoTs).toLocaleString("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "2026-11-01" → "nov" */
export const monthShort = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
/** "2026-11-01" → "noviembre" */
export const monthLong = (iso: string) => MONTHS_LONG[Number(iso.slice(5, 7)) - 1];

export function money(v: number): string {
  return "$" + Math.round(v).toLocaleString("es-AR");
}
