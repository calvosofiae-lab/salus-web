import {
  attendsInPerson,
  attendsOnline,
  hasCoverage,
  normalizeText,
  orientationLabel,
} from "@/features/site/lib/format";
import type { SitePro } from "@/features/site/types";

export interface SiteFilters {
  /** Texto libre: nombre, enfoque, motivo, ciudad, provincia o presentación. */
  q: string;
  reason: string;
  profession: "" | "psicologo" | "psiquiatra";
  modality: "" | "virtual" | "presencial";
  coverage: "" | "os";
  gender: "" | "mujer" | "hombre";
  /** Solo con modalidad presencial. */
  province: string;
  /** Botones rápidos del listado: all, presencial, psiquiatria, os o una orientación. */
  quick: string;
}

export const EMPTY_FILTERS: SiteFilters = {
  q: "",
  reason: "",
  profession: "",
  modality: "",
  coverage: "",
  gender: "",
  province: "",
  quick: "all",
};

export function matchesFilters(p: SitePro, f: SiteFilters): boolean {
  const q = normalizeText(f.q.trim());
  if (q) {
    // Cada palabra buscada tiene que ser el comienzo de alguna palabra del perfil: "ana" encuentra
    // a "Ana Pérez" pero no a "semana" en la presentación; "psicoan" encuentra "Psicoanálisis".
    const words = normalizeText(
      [
        p.name,
        p.orientations.map(orientationLabel).join(" "),
        p.reasons.join(" "),
        p.city ?? "",
        p.province ?? "",
        p.bio,
      ].join(" "),
    ).split(/[^a-z0-9]+/);
    const terms = q.split(/[^a-z0-9]+/).filter(Boolean);
    if (!terms.every((t) => words.some((w) => w.startsWith(t)))) return false;
  }
  if (f.reason && !p.reasons.includes(f.reason)) return false;
  if (f.profession && p.profession !== f.profession) return false;
  if (f.modality === "presencial" && !attendsInPerson(p)) return false;
  if (f.modality === "virtual" && !attendsOnline(p)) return false;
  if (f.coverage === "os" && !hasCoverage(p)) return false;
  if (f.gender && p.gender !== f.gender) return false;
  if (f.province && p.province !== f.province) return false;

  switch (f.quick) {
    case "all":
      return true;
    case "presencial":
      return attendsInPerson(p);
    case "psiquiatria":
      return p.profession === "psiquiatra";
    case "os":
      return hasCoverage(p);
    default:
      return p.orientations.includes(f.quick);
  }
}
