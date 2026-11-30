import "server-only";

import { cacheLife } from "next/cache";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { getDefaultAvatar } from "@/lib/avatar";
import { formatLicense } from "@/features/professionals/lib/license";
import { addDaysIso, isoDateInArgentina } from "@/features/appointments/lib/date";
import type { Professional } from "@/features/professionals/types";
import type { HomeData, SitePro, SiteSlot } from "@/features/site/types";

/** Cuántos días de turnos libres se muestran en tarjetas, vitrina y "Turnos disponibles". */
export const UPCOMING_DAYS = 7;

/** Tope de filas por respuesta de la API de Supabase (max_rows, igual en local y en la nube). */
const MAX_ROWS = 1000;
/** Profesionales por consulta de horarios: una semana de cada una entra holgada en MAX_ROWS. */
const SLOTS_GROUP_SIZE = 8;
/** Hasta cuántos días hacia adelante se busca el próximo turno de quien no tiene en la semana. */
const NEXT_SLOT_HORIZON_DAYS = 180;

type UpcomingRow = Database["public"]["Functions"]["get_upcoming_slots"]["Returns"][number];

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
// visita ve un orden distinto. Los horarios libres no dependen de ese orden: se piden al mismo
// tiempo (y salen de la caché de un minuto), así la portada no espera una consulta detrás de otra.
export async function getHomeData(): Promise<HomeData> {
  const supabase = await createClient();
  const today = isoDateInArgentina(new Date());
  const days = Array.from({ length: UPCOMING_DAYS }, (_, i) => addDaysIso(today, i));

  const [{ data: rows, error }, upcoming] = await Promise.all([
    supabase.rpc("search_professionals", {}),
    getUpcomingSlotsCached(today).catch((slotsError) => {
      // Si falla, la web sigue: las tarjetas muestran "escribile" en vez de horarios.
      console.error("getHomeData: no se pudieron traer los horarios libres", slotsError);
      return [] as Awaited<ReturnType<typeof getUpcomingSlotsCached>>;
    }),
  ]);
  if (error) throw error;

  const pros = (rows ?? []).map(toSitePro);
  const slots: Record<string, SiteSlot[]> = {};
  for (const s of upcoming) (slots[s.professionalId] ??= []).push(s.slot);

  return { pros, slots, days };
}

// Los horarios libres de toda la red se calculan como mucho una vez por minuto (la consulta
// recorre una semana de agenda de cada profesional). La ficha y la reserva consultan siempre en
// vivo, así que un horario recién ocupado nunca se puede reservar dos veces.
//
// Devuelve los horarios de los próximos UPCOMING_DAYS días ("Turnos disponibles" y tarjetas) y,
// para quien no tiene ninguno en esa semana, su próximo horario libre aunque sea más adelante:
// toda tarjeta muestra un "próximo turno" si la profesional tiene alguno en la agenda.
//
// "use cache: remote" y no "use cache": en Vercel cada visita puede caer en otra instancia y
// "use cache" guarda en la memoria de esa instancia, así que casi nunca se reutilizaba y la
// portada recalculaba los horarios de toda la red en cada visita (~1,5 s). La versión remote
// guarda en la caché compartida de la plataforma; en local (sin esa caché) usa la memoria.
async function getUpcomingSlotsCached(today: string) {
  "use cache: remote";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });

  // Cliente sin cookies: son datos públicos, iguales para todas las visitas.
  const supabase = createAnonClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );

  const { data: active, error: activeError } = await supabase
    .from("professionals")
    .select("id")
    .eq("is_active", true);
  if (activeError) throw activeError;
  const ids = (active ?? []).map((p) => p.id).sort();

  // La API de Supabase corta cada respuesta en MAX_ROWS filas (max_rows de PostgREST), y
  // get_upcoming_slots ordena por profesional: con toda la red en una sola consulta, a las
  // últimas profesionales del orden no les llegaba ningún horario. Por eso se pide en grupos
  // chicos y, si un grupo igual llega al tope, se parte en dos y se vuelve a pedir.
  async function fetchGroup(group: string[]): Promise<UpcomingRow[]> {
    const { data, error } = await supabase.rpc("get_upcoming_slots", {
      p_professional_ids: group,
      p_from: today,
      p_days: UPCOMING_DAYS,
    });
    if (error) throw error;
    const rows = data ?? [];
    if (rows.length >= MAX_ROWS && group.length > 1) {
      const half = Math.ceil(group.length / 2);
      const [a, b] = await Promise.all([
        fetchGroup(group.slice(0, half)),
        fetchGroup(group.slice(half)),
      ]);
      return [...a, ...b];
    }
    if (rows.length >= MAX_ROWS) {
      console.warn(`getUpcomingSlots: ${group[0]} tiene ${rows.length}+ horarios; se muestran los primeros.`);
    }
    return rows;
  }

  // Próximo horario libre después de la semana visible: primero la fecha
  // (get_next_available_date) y después el primer horario de ese día, con su modalidad.
  async function fetchNextLater(id: string): Promise<UpcomingRow[]> {
    const { data: date, error } = await supabase.rpc("get_next_available_date", {
      p_professional_id: id,
      p_from_date: addDaysIso(today, UPCOMING_DAYS),
      p_horizon_days: NEXT_SLOT_HORIZON_DAYS,
    });
    if (error || !date) return [];
    const { data: rows } = await supabase.rpc("get_upcoming_slots", {
      p_professional_ids: [id],
      p_from: date,
      p_days: 1,
    });
    return (rows ?? []).slice(0, 1);
  }

  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += SLOTS_GROUP_SIZE) groups.push(ids.slice(i, i + SLOTS_GROUP_SIZE));
  const week = (await Promise.all(groups.map(fetchGroup))).flat();

  const withSlots = new Set(week.map((s) => s.professional_id));
  const later = (
    await Promise.all(ids.filter((id) => !withSlots.has(id)).map(fetchNextLater))
  ).flat();

  return [...week, ...later].map((s) => ({
    professionalId: s.professional_id,
    slot: { date: s.slot_date, time: s.start_time.slice(0, 5), modality: s.modality } as SiteSlot,
  }));
}
