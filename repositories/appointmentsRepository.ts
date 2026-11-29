import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";
import type { Appointment, AppointmentStatus } from "@/features/appointments/types";
import type { SurveyCandidate } from "@/features/appointments/lib/survey";

export interface BookAppointmentInput {
  professionalId: string;
  date: string;
  startTime: string;
  firstName: string;
  lastName: string;
  email: string;
  whatsapp: string;
  whatsappCountry: string;
}

export type RepeatFrequency = "none" | "weekly" | "biweekly" | "monthly";

export interface CreateAppointmentAsProfessionalInput extends BookAppointmentInput {
  repeatFrequency: RepeatFrequency;
  repeatCount: number;
}

export interface CreatedAppointmentResult {
  appointmentId: string;
  appointmentDate: string;
  startTime: string;
  conflictCount: number;
}

export async function getAppointmentsForProfessional(
  professionalId: string,
  from: string,
  to: string,
): Promise<Appointment[]> {
  const supabase = createClient();

  // Los turnos cancelados se conservan en la tabla para las estadísticas (get_professional_report
  // los sigue contando por status), pero no deben ensuciar la agenda ni el listado de turnos.
  const { data, error } = await supabase
    .from("appointments")
    .select("*")
    .eq("professional_id", professionalId)
    .neq("status", "cancelado")
    .gte("appointment_date", from)
    .lte("appointment_date", to)
    .order("appointment_date")
    .order("start_time");

  if (error) throw error;
  return data ?? [];
}

// Turnos realizados (solo lo necesario para la regla de "una encuesta por mes").
export async function getDoneAppointmentsForSurvey(
  professionalId: string,
  from: string,
  to: string,
): Promise<SurveyCandidate[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("id, appointment_date, start_time, patient_email, patient_whatsapp")
    .eq("professional_id", professionalId)
    .eq("status", "realizado")
    .gte("appointment_date", from)
    .lte("appointment_date", to);

  if (error) throw error;
  return data ?? [];
}

export async function rescheduleAppointment(
  appointmentId: string,
  date: string,
  startTime: string,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("reschedule_appointment", {
    p_appointment_id: appointmentId,
    p_new_date: date,
    p_new_start_time: startTime,
  });
  if (error) throw error;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
  if (error) throw error;
}

// La reserva pública ya no se hace desde el navegador: ver
// features/appointments/services/bookAppointmentAction.ts.

export async function createAppointmentAsProfessional(
  input: CreateAppointmentAsProfessionalInput,
): Promise<CreatedAppointmentResult[]> {
  const supabase = createClient();

  const { data, error } = await supabase.rpc("create_appointment_as_professional", {
    p_professional_id: input.professionalId,
    p_date: input.date,
    p_start_time: input.startTime,
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_whatsapp: input.whatsapp,
    p_whatsapp_country: input.whatsappCountry,
    p_patient_email: input.email,
    p_repeat_frequency: input.repeatFrequency,
    p_repeat_count: input.repeatCount,
  });

  if (error) throw error;
  return (data ?? []).map((row) => ({
    appointmentId: row.appointment_id,
    appointmentDate: row.appointment_date,
    startTime: row.start_time,
    conflictCount: row.conflict_count,
  }));
}

export async function getScheduleConflicts(professionalId: string): Promise<string[]> {
  const supabase = createClient();

  const { data, error } = await supabase.rpc("get_schedule_conflicts", {
    p_professional_id: professionalId,
  });

  if (error) throw error;
  return (data ?? []).map((row) => row.appointment_id);
}

// Para uso interno server-side (services/emailNotificationService.ts): recibe un cliente ya
// armado (admin) en vez de crear uno de browser, igual que getProfessionalByIdAdmin en
// professionalsRepository.ts.
export async function getAppointmentByIdInternal(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<Appointment | null> {
  const { data, error } = await supabase.from("appointments").select("*").eq("id", id).single();
  if (error) return null;
  return data;
}

// Turnos todavía vigentes de un día puntual, para el recordatorio de la víspera (cron). Recibe
// el cliente admin: corre sin sesión, desde app/api/cron/appointment-reminders/route.ts.
export async function getReservedAppointmentsForDate(
  supabase: SupabaseClient<Database>,
  date: string,
): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select("*")
    .eq("appointment_date", date)
    .eq("status", "reservado")
    .not("patient_email", "is", null)
    .order("start_time");
  if (error) throw error;
  return data;
}
