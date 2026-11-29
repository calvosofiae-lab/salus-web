"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getAppointmentsForProfessional,
  getDoneAppointmentsForSurvey,
  rescheduleAppointment,
  updateAppointmentStatus,
} from "@/repositories/appointmentsRepository";
import {
  notifyAppointmentCancelledEmail,
  notifyAppointmentRescheduledEmail,
  notifyAppointmentSurveyEmail,
} from "@/services/emailNotificationService";
import { getErrorMessage } from "@/lib/errors";
import { firstSurveyOfMonthIds, toWholeMonths } from "@/features/appointments/lib/survey";
import type { Appointment, AppointmentStatus } from "@/features/appointments/types";

export function useMyAppointments(professionalId: string, from: string, to: string) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  // Turnos donde corresponde el botón "Enviar encuesta": el primer realizado del mes con cada
  // paciente (ver firstSurveyOfMonthIds).
  const [surveyIds, setSurveyIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const months = toWholeMonths(from, to);
      const [data, done] = await Promise.all([
        getAppointmentsForProfessional(professionalId, from, to),
        getDoneAppointmentsForSurvey(professionalId, months.from, months.to),
      ]);
      setAppointments(data);
      setSurveyIds(firstSurveyOfMonthIds(done));
      setStatus("ready");
    } catch (err) {
      console.error("Error al cargar turnos:", err);
      setStatus("error");
    }
  }, [professionalId, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeStatus(
    id: string,
    newStatus: AppointmentStatus,
  ): Promise<{ success: true } | { success: false; error: string }> {
    try {
      await updateAppointmentStatus(id, newStatus);
      // La cancelación le cambia el plan al paciente y "realizado" dispara la encuesta de
      // satisfacción; 'no_asistio' es registro interno del profesional y no amerita un mail.
      // El cambio ya quedó guardado, así que un fallo del aviso no se propaga ni demora el
      // refresco de la lista.
      if (newStatus === "cancelado") {
        notifyAppointmentCancelledEmail(id).catch(() => {});
      } else if (newStatus === "realizado") {
        notifyAppointmentSurveyEmail(id).catch(() => {});
      }
      await load();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, "No se pudo cambiar el estado del turno"),
      };
    }
  }

  async function reschedule(
    id: string,
    date: string,
    startTime: string,
  ): Promise<{ success: true } | { success: false; error: string }> {
    // La fecha/hora vieja solo existe en la lista ya cargada: hay que leerla antes de
    // reprogramar, porque después el turno queda con la nueva y se pierde la anterior.
    const previous = appointments.find((a) => a.id === id);

    try {
      await rescheduleAppointment(id, date, startTime);
      if (previous) {
        notifyAppointmentRescheduledEmail(id, previous.appointment_date, previous.start_time).catch(
          () => {},
        );
      }
      await load();
      return { success: true };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, "No se pudo reprogramar el turno") };
    }
  }

  return { appointments, surveyIds, status, changeStatus, reschedule, reload: load };
}
