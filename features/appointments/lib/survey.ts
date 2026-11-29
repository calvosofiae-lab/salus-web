export type SurveyCandidate = {
  id: string;
  appointment_date: string; // YYYY-MM-DD
  start_time: string;
  patient_email: string | null;
  patient_whatsapp: string;
};

// El botón "Enviar encuesta" (WhatsApp) sigue la misma regla que el email automático
// (hasPatientSurveyInMonth): una encuesta por mes calendario por paciente y profesional, en el
// primer turno realizado del mes. Al paciente lo identifica el email y, si no dejó, el WhatsApp.
export function firstSurveyOfMonthIds(done: SurveyCandidate[]): Set<string> {
  const firstByKey = new Map<string, SurveyCandidate>();
  for (const appt of done) {
    const patient =
      appt.patient_email?.trim().toLowerCase() || appt.patient_whatsapp.replace(/\D/g, "");
    if (!patient) continue;
    const key = `${appt.appointment_date.slice(0, 7)}|${patient}`;
    const current = firstByKey.get(key);
    const order = `${appt.appointment_date} ${appt.start_time}`;
    if (!current || order < `${current.appointment_date} ${current.start_time}`) {
      firstByKey.set(key, appt);
    }
  }
  return new Set([...firstByKey.values()].map((a) => a.id));
}

// Amplía un rango de fechas a meses completos: para saber si un turno es el primero del mes hay
// que mirar también los días del mes que quedan fuera del rango que se está mostrando.
export function toWholeMonths(from: string, to: string): { from: string; to: string } {
  const [ty, tm] = to.split("-").map(Number);
  const lastDay = new Date(ty, tm, 0).getDate();
  return {
    from: `${from.slice(0, 7)}-01`,
    to: `${to.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`,
  };
}
