"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppointmentStatusMenu } from "@/features/appointments/components/AppointmentStatusMenu";
import { SlotPicker } from "@/features/appointments/components/SlotPicker";
import { getSelectableStatuses, STATUS_LABELS, STATUS_VARIANT } from "@/features/appointments/constants";
import { formatLongDate, isPastDateTime } from "@/features/appointments/lib/date";
import { buildWhatsappLink } from "@/lib/whatsapp";
import type { Appointment, AppointmentStatus } from "@/features/appointments/types";

type ActionResult = { success: true } | { success: false; error: string };

export function AppointmentListItem({
  appointment,
  professionalId,
  onChangeStatus,
  onReschedule,
  justRescheduledTo,
  onRescheduled,
  isOutOfSchedule,
  canSendSurvey = false,
}: {
  appointment: Appointment;
  professionalId: string;
  onChangeStatus: (status: AppointmentStatus) => Promise<ActionResult>;
  onReschedule: (date: string, startTime: string) => Promise<ActionResult>;
  // Se guarda en el padre (no acá) porque al reprogramar el turno cambia de fecha y esta
  // fila se re-monta bajo otro encabezado de día -- un estado local se perdería justo
  // cuando necesitamos mostrar la confirmación.
  justRescheduledTo: { date: string; time: string } | null;
  onRescheduled: (slot: { date: string; time: string }) => void;
  isOutOfSchedule?: boolean;
  // Solo en el primer turno realizado del mes con ese paciente (una encuesta por mes).
  canSendSurvey?: boolean;
}) {
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ date: string; time: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);
  const isSubmittingRef = useRef(false);
  // Estado pendiente de confirmación (hoy solo 'cancelado' la pide) y el error del último
  // intento de cambio de estado, si el trigger de estados terminales lo rechazó.
  const [pendingStatus, setPendingStatus] = useState<AppointmentStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);

  const selectableStatuses = getSelectableStatuses(
    appointment.status,
    isPastDateTime(appointment.appointment_date, appointment.start_time),
  );

  async function applyStatusChange(status: AppointmentStatus) {
    setStatusError(null);
    setIsChangingStatus(true);
    try {
      const result = await onChangeStatus(status);
      if (!result.success) setStatusError(result.error);
      else setPendingStatus(null);
    } finally {
      setIsChangingStatus(false);
    }
  }

  function handleStatusChange(status: AppointmentStatus) {
    setStatusError(null);
    // Cancelar oculta el turno de los listados (el dato se conserva para las estadísticas):
    // se confirma antes de aplicarlo porque no tiene vuelta atrás desde la UI.
    if (status === "cancelado") {
      setPendingStatus(status);
      return;
    }
    applyStatusChange(status);
  }

  async function handleCopyEmail() {
    if (!appointment.patient_email) return;
    await navigator.clipboard.writeText(appointment.patient_email);
    setEmailCopied(true);
    setTimeout(() => setEmailCopied(false), 2000);
  }

  const surveyLink =
    canSendSurvey && appointment.status === "realizado" && appointment.rating_token
      ? `${typeof window !== "undefined" ? window.location.origin : ""}/valoracion/${appointment.rating_token}`
      : null;

  const surveyWhatsappHref = surveyLink
    ? buildWhatsappLink(
        appointment.patient_whatsapp,
        appointment.patient_whatsapp_country,
        `Hola ${appointment.patient_first_name}, gracias por tu visita. ¿Nos ayudás completando esta breve encuesta de satisfacción? ${surveyLink}`,
      )
    : null;

  const rescheduleWhatsappHref = justRescheduledTo
    ? buildWhatsappLink(
        appointment.patient_whatsapp,
        appointment.patient_whatsapp_country,
        `Hola ${appointment.patient_first_name}, tu turno fue reprogramado. Nueva fecha: ${formatLongDate(justRescheduledTo.date)} a las ${justRescheduledTo.time.slice(0, 5)} hs.`,
      )
    : null;

  function openReschedule() {
    setRescheduleError(null);
    setSelectedSlot(null);
    setIsRescheduling(true);
  }

  async function handleConfirmReschedule() {
    if (!selectedSlot || isSubmittingRef.current) return;
    const slot = selectedSlot;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setRescheduleError(null);
    try {
      const result = await onReschedule(slot.date, slot.time);
      if (result.success) {
        onRescheduled(slot);
        setIsRescheduling(false);
        setSelectedSlot(null);
      } else {
        setRescheduleError(result.error);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border rounded-md px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            {appointment.start_time.slice(0, 5)} · {appointment.patient_first_name}{" "}
            {appointment.patient_last_name}
          </span>
          <span className="text-xs text-muted-foreground">
            WhatsApp: {appointment.patient_whatsapp}
          </span>
          {appointment.patient_email && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Email: {appointment.patient_email}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-1.5"
                onClick={handleCopyEmail}
              >
                {emailCopied ? (
                  <>
                    <Check className="size-3.5" aria-hidden="true" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copiar
                  </>
                )}
              </Button>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={STATUS_VARIANT[appointment.status]}>
            {STATUS_LABELS[appointment.status]}
          </Badge>
          {appointment.modality && (
            <Badge variant="outline" title="Modalidad que eligió el paciente al reservar">
              {appointment.modality === "virtual" ? "Virtual" : "Presencial"}
            </Badge>
          )}
          {appointment.status === "realizado" &&
            (appointment.reviewed ? (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="size-3.5" />
                Calificado
              </Badge>
            ) : (
              surveyWhatsappHref && (
                <Button asChild size="sm" variant="outline">
                  <a href={surveyWhatsappHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-3.5" />
                    Enviar encuesta
                  </a>
                </Button>
              )
            ))}
          {appointment.status === "reservado" && (
            <Button
              size="sm"
              variant="outline"
              disabled={isRescheduling}
              onClick={openReschedule}
            >
              <CalendarClock className="size-3.5" />
              Reprogramar
            </Button>
          )}
          {selectableStatuses.length > 0 && (
            <AppointmentStatusMenu options={selectableStatuses} onChange={handleStatusChange} />
          )}
        </div>
      </div>

      {pendingStatus === "cancelado" && (
        <div
          role="alertdialog"
          className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2"
        >
          <p className="flex items-center gap-1.5 text-xs text-amber-900">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
            Al cancelar, este turno deja de verse en los listados (el dato se conserva para las
            estadísticas). ¿Confirmás?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              disabled={isChangingStatus}
              aria-busy={isChangingStatus}
              onClick={() => applyStatusChange("cancelado")}
            >
              {isChangingStatus && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              Sí, cancelar
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isChangingStatus}
              onClick={() => setPendingStatus(null)}
            >
              No
            </Button>
          </div>
        </div>
      )}

      {statusError && (
        <p role="alert" className="text-sm text-red-600">
          {statusError}
        </p>
      )}

      {isRescheduling && (
        <div className="flex flex-col gap-3 rounded-md border bg-muted/30 p-3">
          <p className="text-xs font-medium text-brand-navy">Elegí el nuevo día y horario</p>
          <SlotPicker
            compact
            professionalId={professionalId}
            selectedSlot={selectedSlot}
            onSelectSlot={(date, time) => setSelectedSlot({ date, time })}
          />
          {rescheduleError && (
            <p role="alert" className="text-sm text-red-600">
              {rescheduleError}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!selectedSlot || isSubmitting}
              aria-busy={isSubmitting}
              onClick={handleConfirmReschedule}
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              {isSubmitting ? "Reprogramando..." : "Confirmar reprogramación"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setIsRescheduling(false)}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {isOutOfSchedule && appointment.status === "reservado" && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          Este turno quedó fuera de tu disponibilidad actual. Reprogramalo o avisale al
          paciente.
        </div>
      )}

      {justRescheduledTo && rescheduleWhatsappHref && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-brand-teal/40 bg-brand-teal/5 px-3 py-2"
        >
          <p className="flex items-center gap-1.5 text-xs text-brand-navy">
            <CheckCircle2 className="size-3.5 shrink-0 text-brand-teal" aria-hidden="true" />
            Turno reprogramado para el {formatLongDate(justRescheduledTo.date)} a las{" "}
            {justRescheduledTo.time.slice(0, 5)} hs.
          </p>
          <Button asChild size="sm" variant="outline">
            <a href={rescheduleWhatsappHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-3.5" aria-hidden="true" />
              Avisar por WhatsApp
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
