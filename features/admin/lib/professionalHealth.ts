import type { ProfessionalStat } from "@/repositories/adminStatsRepository";

export type HealthLevel = "bad" | "warn" | "info" | "ok";

const DAY = 24 * 60 * 60 * 1000;

export const isNewcomer = (p: ProfessionalStat) =>
  Date.now() - new Date(p.created_at).getTime() < 30 * DAY;

export const isBoosted = (p: ProfessionalStat) =>
  !!p.boost_until && new Date(p.boost_until).getTime() > Date.now();

export const isFeatured = (p: ProfessionalStat) => p.is_premium || p.is_featured_of_month;

/** Lo que conviene corregir del perfil, en el orden en que más afecta las reservas. */
export function profileIssues(p: ProfessionalStat): string[] {
  const issues: string[] = [];
  if (p.weekly_hours === 0) issues.push("Sin horarios cargados");
  else if (p.free_slots_7d === 0) issues.push("Sin turnos libres esta semana");
  else if (p.weekly_hours < 10) issues.push(`Pocas horas (${p.weekly_hours.toLocaleString("es-AR")} h por semana)`);
  if (p.profession === "psicologo" && p.orientation_count === 0) issues.push("Cargar orientación");
  if (!p.has_photo) issues.push("Sin foto");
  if (!p.has_description) issues.push("Presentación muy corta");
  if (!p.has_fee) issues.push("Sin valor de la sesión");
  if (p.reason_count < 3) issues.push(`${p.reason_count} motivos de consulta`);
  return issues;
}

/** Estado corto para la tabla: el problema más grave, o "Nueva" / "Completo". */
export function healthOf(p: ProfessionalStat): [HealthLevel, string] {
  if (p.weekly_hours === 0) return ["bad", "Sin horarios"];
  if (p.free_slots_7d === 0) return ["bad", "Agenda llena o bloqueada"];
  if (p.profession === "psicologo" && p.orientation_count === 0) return ["warn", "Sin orientación"];
  if (profileIssues(p).length > 0) return ["warn", "Para corregir"];
  if (isNewcomer(p)) return ["info", p.gender === "hombre" ? "Nuevo" : "Nueva"];
  return ["ok", "Completo"];
}

export const HEALTH_CLASS: Record<HealthLevel, string> = {
  bad: "bg-[#F6E3E1] text-[#9a3c33]",
  warn: "bg-[#F4E8D3] text-[#7a5518]",
  info: "bg-[#E9EEF4] text-[#1B2F48]",
  ok: "bg-[#EEF4F1] text-[#2f5f52]",
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthShort = (iso: string) => MONTHS[new Date(iso).getMonth()];
export const monthLabel = (isoDate: string) => {
  const [, m] = isoDate.split("-").map(Number);
  const label = MONTHS[m - 1];
  return label.charAt(0).toUpperCase() + label.slice(1);
};
