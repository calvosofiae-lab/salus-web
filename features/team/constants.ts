import type { TeamTopicStatus } from "@/types/database";

export const TEAM_CHANGED_EVENT = "salus:equipo:cambio";

export const DEFAULT_ANSWERS = ["Me gusta", "Cambiaría algo", "No"];

export const STATUS_ORDER: TeamTopicStatus[] = ["revisar", "aprobado", "desarrollo", "publicado", "descartado"];

export const STATUS: Record<TeamTopicStatus, { label: string; filter: string; className: string }> = {
  revisar: { label: "Para revisar", filter: "Para revisar", className: "bg-[#FDF0D5] text-[#7a5518]" },
  aprobado: { label: "Aprobado", filter: "Aprobados", className: "bg-[#E1F1E8] text-[#2D6A4F]" },
  desarrollo: { label: "En desarrollo", filter: "En desarrollo", className: "bg-[#E3ECF7] text-[#2C5282]" },
  publicado: { label: "Publicado", filter: "Publicados", className: "bg-[#ECE8F5] text-[#553C9A]" },
  descartado: { label: "Descartado", filter: "Descartados", className: "bg-[#EEEAE3] text-[#5B6875]" },
};
