"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatMonthYear, isoDateInArgentina, todayIso } from "@/features/appointments/lib/date";
import { monthLabel } from "@/features/admin/lib/professionalHealth";
import {
  getDeactivations,
  setDeactivationDate,
  type Deactivation,
} from "@/repositories/deactivationsRepository";

const STRIP_MONTHS = 6;

// Los meses se manejan como "YYYY-MM".
function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
const monthTitle = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return formatMonthYear(y, m - 1);
};
const formatDay = (iso: string) => iso.split("-").reverse().join("/");

function DateEditor({
  row,
  today,
  onSaved,
  onCancel,
}: {
  row: Deactivation;
  today: string;
  onSaved: (date: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(row.deactivated_on ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "2020-01-01" && date <= today;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await setDeactivationDate(row.id, date);
      onSaved(date);
    } catch (err) {
      console.error("Error al guardar la fecha de baja:", err);
      setError("No se pudo guardar. Probá de nuevo.");
      setSaving(false);
    }
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <input
        type="date"
        aria-label={`Fecha de baja de ${row.professional_name}`}
        min="2020-01-01"
        max={today}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="rounded-xl border-[1.5px] border-[#E6E1D8] bg-white px-2 py-1 text-sm"
      />
      <Button type="button" size="sm" disabled={!valid || saving} onClick={save}>
        {saving ? "Guardando..." : "Guardar"}
      </Button>
      <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={onCancel}>
        Cancelar
      </Button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

export function DeactivationsReport() {
  const [rows, setRows] = useState<Deactivation[] | null>(null);
  const [failed, setFailed] = useState(false);
  // "Hoy" se lee recién en el navegador (ver WeeklyBookingsReport).
  const [today, setToday] = useState<string | null>(null);
  const [month, setMonth] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await getDeactivations());
    } catch (err) {
      console.error("Error al cargar las bajas:", err);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const now = todayIso();
    setToday(now);
    setMonth(now.slice(0, 7));
    load();
  }, [load]);

  const byMonth = useMemo(() => {
    const map = new Map<string, Deactivation[]>();
    for (const row of rows ?? []) {
      if (!row.deactivated_on) continue;
      const key = row.deactivated_on.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return map;
  }, [rows]);

  if (failed) return <p className="text-sm text-red-500">Error al cargar las bajas.</p>;
  if (!rows || !today) return <p className="text-sm text-muted-foreground">Cargando bajas...</p>;

  const currentMonth = today.slice(0, 7);
  const strip = Array.from({ length: STRIP_MONTHS }, (_, i) =>
    addMonths(currentMonth, i - STRIP_MONTHS + 1),
  );
  // Primer mes con registro automático. Antes de eso, un mes sin fechas cargadas no es "0 bajas":
  // no se sabe.
  const sinceDay = rows.length
    ? isoDateInArgentina(new Date(rows.map((r) => r.created_at).sort()[0]))
    : today;
  const since = sinceDay.slice(0, 7);
  const countOf = (m: string) => {
    const n = byMonth.get(m)?.length ?? 0;
    return n === 0 && m < since ? "—" : String(n);
  };

  const shown = byMonth.get(month) ?? [];
  const undated = rows.filter((r) => !r.deactivated_on && !r.reactivated_on);

  function renderDate(row: Deactivation) {
    if (editing === row.id) {
      return (
        <DateEditor
          row={row}
          today={today!}
          onCancel={() => setEditing(null)}
          onSaved={(date) => {
            setEditing(null);
            setMonth(date.slice(0, 7));
            load();
          }}
        />
      );
    }
    return (
      <span className="flex items-center gap-3 text-muted-foreground">
        {row.deactivated_on && <span>{formatDay(row.deactivated_on)}</span>}
        <button
          type="button"
          className="text-xs font-semibold text-primary hover:underline"
          aria-label={`${row.deactivated_on ? "Cambiar" : "Poner"} fecha de ${row.professional_name}`}
          onClick={() => setEditing(row.id)}
        >
          {row.deactivated_on ? "Cambiar fecha" : "Poner fecha"}
        </button>
      </span>
    );
  }

  return (
    <section
      aria-label="Bajas del mes"
      className="flex flex-col gap-4 rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-brand-navy">Bajas del mes</h2>
        <div className="flex items-center gap-2 text-sm">
          <Button type="button" size="sm" variant="outline" aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))}>
            ‹
          </Button>
          <span className="min-w-[9.5rem] text-center font-medium">{monthTitle(month)}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label="Mes siguiente"
            disabled={month >= currentMonth}
            onClick={() => setMonth(addMonths(month, 1))}
          >
            ›
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {strip.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === month}
            onClick={() => setMonth(m)}
            className={cn(
              "rounded-2xl border-[1.5px] px-3 py-2 text-left transition-colors",
              m === month ? "border-primary bg-[#EEF4F1]" : "border-[#E6E1D8] hover:border-primary",
            )}
          >
            <span className="block text-xs text-muted-foreground">{monthLabel(`${m}-01`)}</span>
            <b className="text-xl text-primary">{countOf(m)}</b>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {month < since
            ? `Las bajas se registran solas desde ${monthTitle(since).toLowerCase()}. Para este mes no hay fechas cargadas.`
            : month === since
              ? `No hay bajas registradas en este mes. El registro empezó el ${formatDay(sinceDay)}.`
              : "No hubo bajas en este mes."}
        </p>
      ) : (
        <div>
          <p className="text-sm">
            <b className="text-primary">{shown.length}</b>{" "}
            {shown.length === 1 ? "baja" : "bajas"} en {monthTitle(month).toLowerCase()}:
          </p>
          <ul className="mt-2 divide-y text-sm">
            {shown.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">
                  {row.professional_name}
                  {row.reactivated_on && (
                    <span className="ml-2 rounded-full bg-[#EEF4F1] px-2 py-0.5 text-xs font-medium text-[#2f5f52]">
                      volvió el {formatDay(row.reactivated_on)}
                    </span>
                  )}
                </span>
                {renderDate(row)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {undated.length > 0 && (
        <details className="rounded-2xl bg-[#F3EFE7] px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-primary">
            {undated.length} {undated.length === 1 ? "inactiva" : "inactivas"} de antes, sin fecha
          </summary>
          <p className="mt-2 text-muted-foreground">
            Ya estaban inactivas cuando se empezó a llevar este registro. Si saben cuándo se dieron
            de baja, pongan la fecha y se suman a ese mes.
          </p>
          <ul className="mt-1 divide-y divide-[#E6E1D8]">
            {undated.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{row.professional_name}</span>
                {renderDate(row)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
