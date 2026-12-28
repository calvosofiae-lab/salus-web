import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

// Bajas de profesionales (migración 20261227000000). Las registra un trigger de la base al dar
// de baja o reactivar; desde acá solo se leen y se corrige la fecha.

export type Deactivation = Database["public"]["Tables"]["professional_deactivations"]["Row"];

export async function getDeactivations(): Promise<Deactivation[]> {
  const { data, error } = await createClient()
    .from("professional_deactivations")
    .select("*")
    .order("deactivated_on", { ascending: false })
    .order("professional_name");
  if (error) throw error;
  return data ?? [];
}

export async function setDeactivationDate(id: string, date: string): Promise<void> {
  const { error } = await createClient()
    .from("professional_deactivations")
    .update({ deactivated_on: date })
    .eq("id", id);
  if (error) throw error;
}
