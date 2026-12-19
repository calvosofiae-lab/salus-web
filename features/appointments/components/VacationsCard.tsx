"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarOff, Loader2, Plane, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAppointmentsForProfessional } from "@/repositories/appointmentsRepository";
import { addDaysIso, todayIso } from "@/features/appointments/lib/date";
import type { Appointment, AvailabilityBlock } from "@/features/appointments/types";

// Vacaciones y días libres: un período "desde / hasta" en el que no se puede reservar.
// Usa la misma tabla que "Bloquear día" del panel del día (availability_blocks, con
// start_date/end_date; la base ya rechaza dos períodos que se pisan). Los turnos ya reservados
// en esas fechas no se cancelan solos: se muestran antes de guardar para que la profesional los
// reprograme o cancele, y se avisa al paciente como siempre.

const DOW = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "lun 5 ene" */
function shortDate(iso: string) {
  const d = parse(iso);
  return `${DOW[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function daysBetween(from: string, to: string) {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000) + 1;
}

function rangeLabel(from: string, to: string) {
  if (from === to) return shortDate(from);
  return `del ${shortDate(from)} al ${shortDate(to)}`;
}

export function VacationsCard({
  professionalId,
  blocks,
  addBlock,
  removeBlock,
  isSaving,
  error,
  onChanged,
  onSelectDate,
}: {
  professionalId: string;
  blocks: AvailabilityBlock[];
  addBlock: (startDate: string, endDate: string, reason: string) => Promise<boolean>;
  removeBlock: (id: string) => Promise<void>;
  isSaving: boolean;
  error: string | null;
  onChanged: () => void;
  onSelectDate: (date: string) => void;
}) {
  const today = useMemo(() => todayIso(), []);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [booked, setBooked] = useState<Appointment[] | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const validRange = !!from && !!to && to >= from;

  // Turnos ya reservados dentro del período elegido (se consultan al cambiar las fechas).
  useEffect(() => {
    if (!validRange) {
      setBooked(null);
      return;
    }
    let cancelled = false;
    getAppointmentsForProfessional(professionalId, from, to)
      .then((rows) => {
        if (!cancelled) setBooked(rows.filter((a) => a.status === "reservado"));
      })
      .catch(() => !cancelled && setBooked(null));
    return () => {
      cancelled = true;
    };
  }, [professionalId, from, to, validRange]);

  // Períodos que todavía no terminaron, del más cercano al más lejano. Los de un solo día
  // también aparecen: son los "Bloquear día" del calendario.
  const upcoming = useMemo(
    () =>
      blocks
        .filter((b) => b.end_date >= today)
        .sort((a, b) => a.start_date.localeCompare(b.start_date)),
    [blocks, today],
  );

  async function handleSave() {
    if (!validRange) return;
    const ok = await addBlock(from, to, reason.trim());
    if (ok) {
      setSaved(rangeLabel(from, to));
      setFrom("");
      setTo("");
      setReason("");
      onChanged();
    }
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base text-brand-navy">
          <Plane className="size-4 text-brand-teal-dark" aria-hidden="true" />
          Vacaciones y días libres
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Cargá el período en el que no atendés (vacaciones, un congreso, una licencia). Esos días
          nadie puede reservar. Los turnos que ya tenías en esas fechas no se cancelan solos: te los
          mostramos antes de guardar.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="vac-from">Desde</Label>
            <Input
              id="vac-from"
              type="date"
              min={today}
              value={from}
              onChange={(e) => {
                const value = e.target.value;
                setFrom(value);
                setSaved(null);
                // "Hasta" acompaña a "Desde" mientras no se eligió uno posterior.
                if (!to || to < value) setTo(value);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="vac-to">Hasta (inclusive)</Label>
            <Input
              id="vac-to"
              type="date"
              min={from || today}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setSaved(null);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="vac-reason">
              Motivo <span className="font-normal text-muted-foreground">(opcional, solo lo ves vos)</span>
            </Label>
            <Input
              id="vac-reason"
              placeholder="Ej.: vacaciones de verano"
              maxLength={80}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <Button type="button" disabled={!validRange || isSaving} onClick={handleSave}>
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CalendarOff className="size-4" aria-hidden="true" />
            )}
            Guardar período
          </Button>
        </div>

        {validRange && (
          <div className="flex flex-col gap-2 rounded-xl bg-[#F4F1EB] px-4 py-3 text-sm">
            <p className="text-brand-navy">
              <b>{daysBetween(from, to)} {daysBetween(from, to) === 1 ? "día" : "días"}</b>{" "}
              sin reservas, {rangeLabel(from, to)}. Volvés a recibir reservas el{" "}
              {shortDate(addDaysIso(to, 1))}.
            </p>
            {booked && booked.length > 0 && (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                <p className="flex items-center gap-2 font-medium">
                  <TriangleAlert className="size-4" aria-hidden="true" />
                  Ya tenés {booked.length} {booked.length === 1 ? "turno reservado" : "turnos reservados"}{" "}
                  en esas fechas. No se cancelan solos:
                </p>
                <ul className="flex flex-col gap-1 pl-6">
                  {booked.slice(0, 6).map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className="underline-offset-2 hover:underline"
                        onClick={() => onSelectDate(a.appointment_date)}
                      >
                        {shortDate(a.appointment_date)} · {a.start_time.slice(0, 5)} ·{" "}
                        {a.patient_first_name} {a.patient_last_name?.charAt(0)}.
                      </button>
                    </li>
                  ))}
                  {booked.length > 6 && <li>y {booked.length - 6} más.</li>}
                </ul>
                <p className="text-xs">
                  Tocá uno para ir a ese día y reprogramarlo o cancelarlo. Podés guardar el período
                  igual.
                </p>
              </div>
            )}
          </div>
        )}

        {saved && (
          <p role="status" className="text-sm font-medium text-brand-teal-dark">
            Listo: {saved} quedó sin reservas.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-brand-navy">Próximos días sin atención</h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tenés días bloqueados por delante.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[#E6E1D8] rounded-xl border border-[#E6E1D8] bg-white">
              {upcoming.map((b) => {
                const days = daysBetween(b.start_date, b.end_date);
                return (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <span className="grid size-9 place-items-center rounded-full bg-[#EEF4F1] text-brand-teal-dark">
                      {days > 1 ? (
                        <Plane className="size-4" aria-hidden="true" />
                      ) : (
                        <CalendarOff className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium text-brand-navy">
                        {rangeLabel(b.start_date, b.end_date)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {days} {days === 1 ? "día" : "días"}
                        {b.reason ? ` · ${b.reason}` : ""}
                      </span>
                    </div>
                    {confirmRemove === b.id ? (
                      <span className="flex items-center gap-2">
                        <span className="text-muted-foreground">¿Volver a abrir estos días?</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isSaving}
                          onClick={async () => {
                            await removeBlock(b.id);
                            setConfirmRemove(null);
                            onChanged();
                          }}
                        >
                          Sí, quitar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmRemove(null)}
                        >
                          No
                        </Button>
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmRemove(b.id)}
                      >
                        Quitar
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
