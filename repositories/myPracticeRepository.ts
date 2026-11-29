import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

// "Mis pacientes" y "Mis ingresos" del panel profesional (migración 20261202000000). La base
// controla todo: cada profesional ve solo lo suyo, y si Sofi y Cele apagan la sección las
// funciones dejan de devolver datos.

export type ProFeatures = Database["public"]["Functions"]["get_professional_features"]["Returns"][number];
export type MyPatient = Database["public"]["Functions"]["get_my_patients"]["Returns"][number];
export type MyIncomeMonth = Database["public"]["Functions"]["get_my_income"]["Returns"][number];
export type PatientNote = Database["public"]["Tables"]["patient_notes"]["Row"];

export const NOTE_MAX = 1000;

export async function getProFeatures(): Promise<ProFeatures> {
  const { data, error } = await createClient().rpc("get_professional_features");
  if (error) throw error;
  return data?.[0] ?? { patients: false, income: false };
}

export async function getMyPatients(): Promise<MyPatient[]> {
  const { data, error } = await createClient().rpc("get_my_patients");
  if (error) throw error;
  return data ?? [];
}

export async function getMyIncome(monthsBack = 6, monthsAhead = 2): Promise<MyIncomeMonth[]> {
  const { data, error } = await createClient().rpc("get_my_income", {
    p_months_back: monthsBack,
    p_months_ahead: monthsAhead,
  });
  if (error) throw error;
  return data ?? [];
}

export async function getPatientNotes(professionalId: string, patientKey: string): Promise<PatientNote[]> {
  const { data, error } = await createClient()
    .from("patient_notes")
    .select("*")
    .eq("professional_id", professionalId)
    .eq("patient_key", patientKey)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addPatientNote(professionalId: string, patientKey: string, body: string): Promise<void> {
  const { error } = await createClient()
    .from("patient_notes")
    .insert({ professional_id: professionalId, patient_key: patientKey, body: body.trim() });
  if (error) throw error;
}

export async function updatePatientNote(id: string, body: string): Promise<void> {
  const { error } = await createClient().from("patient_notes").update({ body: body.trim() }).eq("id", id);
  if (error) throw error;
}

export async function deletePatientNote(id: string): Promise<void> {
  const { error } = await createClient().from("patient_notes").delete().eq("id", id);
  if (error) throw error;
}

/** Solo admins (la política de search_settings lo controla). */
export async function setProFeatures(changes: { pro_patients_enabled?: boolean; pro_income_enabled?: boolean }) {
  const { error } = await createClient()
    .from("search_settings")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
}
