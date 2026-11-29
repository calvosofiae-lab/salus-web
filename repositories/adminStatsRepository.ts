import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

// Estadísticas del panel de Sofi y Cele (migración 20261130000000). Todas las funciones de la
// base controlan que quien llama sea admin.

export type MonthlyStat = Database["public"]["Functions"]["get_admin_monthly_stats"]["Returns"][number];
export type ProfessionalStat =
  Database["public"]["Functions"]["get_admin_professional_stats"]["Returns"][number];
export type SearchUse = Database["public"]["Functions"]["get_admin_search_breakdown"]["Returns"][number];
export type SearchSettings = Database["public"]["Tables"]["search_settings"]["Row"];

export async function getMonthlyStats(months = 6): Promise<MonthlyStat[]> {
  const { data, error } = await createClient().rpc("get_admin_monthly_stats", { p_months: months });
  if (error) throw error;
  return data ?? [];
}

export async function getProfessionalStats(): Promise<ProfessionalStat[]> {
  const { data, error } = await createClient().rpc("get_admin_professional_stats");
  if (error) throw error;
  return data ?? [];
}

export async function getSearchBreakdown(days = 30): Promise<SearchUse[]> {
  const { data, error } = await createClient().rpc("get_admin_search_breakdown", { p_days: days });
  if (error) throw error;
  return data ?? [];
}

export async function getSearchSettings(): Promise<SearchSettings | null> {
  const { data, error } = await createClient().from("search_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return data;
}

export async function saveSearchSettings(featuredLevel: number, newcomerLevel: number): Promise<void> {
  const { error } = await createClient()
    .from("search_settings")
    .update({
      featured_level: featuredLevel,
      newcomer_level: newcomerLevel,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) throw error;
}

/** Impulsa a una profesional por dos semanas (o le saca el impulso con `null`). */
export async function setProfessionalBoost(professionalId: string, until: string | null): Promise<void> {
  const { error } = await createClient()
    .from("professionals")
    .update({ boost_until: until })
    .eq("id", professionalId);
  if (error) throw error;
}
