import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getDefaultAvatar } from "@/lib/avatar";
import { formatLicense } from "@/features/professionals/lib/license";
import { addDaysIso, isoDateInArgentina } from "@/features/appointments/lib/date";
import type { Professional } from "@/features/professionals/types";
import type { HomeData, SitePro, SiteSlot } from "@/features/site/types";

/** Cuántos días de turnos libres se muestran en tarjetas, vitrina y "Turnos disponibles". */
export const UPCOMING_DAYS = 7;

export function toSitePro(p: Professional): SitePro {
  return {
    id: p.id,
    name: (p.full_name || "Profesional SALUS").replace(/\s+/g, " ").trim(),
    profession: p.profession,
    gender: p.gender,
    license: formatLicense(p),
    fee: p.consultation_fee,
    province: p.province,
    city: p.city,
    modality: p.modality ?? [],
    coverage: p.coverage ?? [],
    insurances: p.health_insurances ?? [],
    reasons: p.consultation_reasons ?? [],
    // Solo psicólogos/as tienen orientación; el chequeo cubre datos viejos.
    orientations: p.profession === "psicologo" ? (p.orientations ?? []) : [],
    // Sin reseñas no se muestra puntaje (ver 20260807030000).
    rating: p.review_count > 0 ? p.average_rating : null,
    reviewCount: p.review_count ?? 0,
    isPremium: p.is_premium,
    isFeaturedOfMonth: p.is_featured_of_month,
    isNew:
      (!!p.boost_until && new Date(p.boost_until).getTime() > Date.now()) ||
      Date.now() - new Date(p.created_at).getTime() < 30 * 24 * 60 * 60 * 1000,
    photo: p.photo_url || getDefaultAvatar(p.gender),
    bio: p.description ?? "",
  };
}

// Datos de la portada. search_professionals sin filtros devuelve todos los activos en el orden
// rotativo de siempre (al azar, con menos peso para quien ya tiene muchos turnos), así que cada
// visita ve un orden distinto. Los horarios libres salen de una sola consulta.
export async function getHomeData(): Promise<HomeData> {
  const supabase = await createClient();

  const { data: rows, error } = await supabase.rpc("search_professionals", {});
  if (error) throw error;

  const pros = (rows ?? []).map(toSitePro);
  const today = isoDateInArgentina(new Date());
  const days = Array.from({ length: UPCOMING_DAYS }, (_, i) => addDaysIso(today, i));

  const slots: Record<string, SiteSlot[]> = {};
  if (pros.length > 0) {
    const { data: free, error: slotsError } = await supabase.rpc("get_upcoming_slots", {
      p_professional_ids: pros.map((p) => p.id),
      p_from: today,
      p_days: UPCOMING_DAYS,
    });
    // Si falla, la web sigue: las tarjetas muestran "escribile" en vez de horarios.
    if (slotsError) {
      console.error("getHomeData: no se pudieron traer los horarios libres", slotsError);
    } else {
      for (const s of free ?? []) {
        (slots[s.professional_id] ??= []).push({
          date: s.slot_date,
          time: s.start_time.slice(0, 5),
          modality: s.modality,
        });
      }
    }
  }

  return { pros, slots, days };
}
