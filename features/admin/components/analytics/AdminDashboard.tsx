"use client";

import { useEffect, useState } from "react";
import { BarChart, Box, Insight, Kpi } from "@/features/admin/components/analytics/BarChart";
import { isFeatured, monthLabel } from "@/features/admin/lib/professionalHealth";
import {
  getMonthlyStats,
  getProfessionalStats,
  getSearchBreakdown,
  type MonthlyStat,
  type ProfessionalStat,
  type SearchUse,
} from "@/repositories/adminStatsRepository";

const MONTHS_LONG = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const FILTER_NAMES: Record<string, string> = {
  reason: "Motivo",
  modality: "Modalidad",
  profession: "Especialidad",
  province: "Provincia",
  coverage: "Cobertura",
  gender: "Género",
  quick: "Botón rápido",
};
const VALUE_NAMES: Record<string, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  psicologo: "Psicología",
  psiquiatra: "Psiquiatría",
  os: "Obra social o reintegro",
  mujer: "Mujer",
  hombre: "Hombre",
  psiquiatria: "Psiquiatría",
};

function pct(a: number, b: number) {
  return b ? Math.round(((a - b) / b) * 100) : null;
}

export function AdminDashboard() {
  const [months, setMonths] = useState<MonthlyStat[] | null>(null);
  const [pros, setPros] = useState<ProfessionalStat[] | null>(null);
  const [searches, setSearches] = useState<SearchUse[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getMonthlyStats(6), getProfessionalStats(), getSearchBreakdown(30)])
      .then(([m, p, s]) => {
        setMonths(m);
        setPros(p);
        setSearches(s);
      })
      .catch((e) => {
        console.error("Tablero:", e);
        setError("No pudimos cargar las estadísticas. Probá recargar la página.");
      });
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!months || !pros) return <p className="text-sm text-muted-foreground">Cargando tablero…</p>;

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const current = months[months.length - 1];
  const previous = months[months.length - 2];
  const beforePrevious = months[months.length - 3];
  const projection = Math.round((Number(current.bookings) / dayOfMonth) * daysInMonth);
  const prevChange = previous && beforePrevious ? pct(Number(previous.bookings), Number(beforePrevious.bookings)) : null;
  const active = pros.length;
  const newThisMonth = pros.filter((p) => {
    const d = new Date(p.created_at);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;
  const featured = pros.filter(isFeatured).length;
  const prevMonthName = previous ? MONTHS_LONG[Number(previous.month.slice(5, 7)) - 1] : "";
  const currentMonthName = MONTHS_LONG[Number(current.month.slice(5, 7)) - 1];

  const perPro = months.map((m, i) => {
    const isCurrent = i === months.length - 1;
    // Meses sin profesionales activas (antes del lanzamiento) quedan en 0, no se divide por 0.
    const activeAt = Number(m.active_professionals);
    const value = activeAt ? Number(m.bookings) / activeAt : 0;
    return {
      label: monthLabel(m.month),
      value: isCurrent ? 0 : Math.round(value * 10) / 10,
      projection: isCurrent && activeAt ? Math.round((projection / activeAt) * 10) / 10 : undefined,
      tip: activeAt
        ? `${monthLabel(m.month)}: ${(isCurrent ? projection / activeAt : value).toLocaleString("es-AR", { maximumFractionDigits: 1 })} por profesional${isCurrent ? " (proyección)" : ""}`
        : `${monthLabel(m.month)}: sin profesionales activas`,
    };
  });
  const firstWithData = perPro.find((p) => p.value > 0);
  const lastClosed = perPro[perPro.length - 2];

  const byProvince = Object.entries(
    pros.reduce<Record<string, number>>((acc, p) => {
      const k = p.province || "Sin provincia (virtual)";
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxProvince = Math.max(1, ...byProvince.map(([, v]) => v));

  const views30 = pros.reduce((s, p) => s + Number(p.profile_views_30d), 0);
  const bookings30 = pros.reduce((s, p) => s + Number(p.bookings_30d), 0);
  const homeViews = Number(current.home_views);
  const measuring = months.some((m) => Number(m.profile_views) + Number(m.home_views) + Number(m.searches) > 0);
  const topSearches = Object.entries(
    searches.reduce<Record<string, SearchUse[]>>((acc, s) => {
      (acc[s.filter_key] ??= []).push(s);
      return acc;
    }, {}),
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-3xl font-bold text-primary">Tablero</h1>
        <p className="text-[15px] text-muted-foreground">
          Reservas hechas por pacientes desde la web (sin contar las que carga cada profesional ni
          las canceladas).
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          title={`Reservas en ${prevMonthName}`}
          value={previous ? Number(previous.bookings).toLocaleString("es-AR") : "—"}
          trend={prevChange == null ? null : { text: `${prevChange > 0 ? "+" : ""}${prevChange}%`, good: prevChange >= 0 }}
          note={prevChange == null ? undefined : "vs. el mes anterior"}
        />
        <Kpi
          title={`${currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1)} (al ${dayOfMonth})`}
          value={Number(current.bookings).toLocaleString("es-AR")}
          note={`ritmo: ~${projection.toLocaleString("es-AR")} en el mes`}
        />
        <Kpi
          title="Profesionales activas"
          value={String(active)}
          trend={newThisMonth ? { text: `+${newThisMonth}`, good: true } : null}
          note={newThisMonth ? `en ${currentMonthName}` : "ninguna nueva este mes"}
        />
        <Kpi
          title="Destacadas (pagan más)"
          value={String(featured)}
          note={`${active ? Math.round((featured / active) * 100) : 0}% de la red`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Box
          title="Reservas de pacientes por mes"
          caption={`${currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1)}: barra llena hasta hoy; punteada, la proyección del mes.`}
        >
          <BarChart
            label="Reservas por mes"
            showValues
            format={(v) => Math.round(v).toLocaleString("es-AR")}
            data={months.map((m, i) => {
              const isCurrent = i === months.length - 1;
              return {
                label: monthLabel(m.month),
                value: Number(m.bookings),
                projection: isCurrent ? projection : undefined,
                tip: isCurrent
                  ? `${monthLabel(m.month)}: ${Number(m.bookings)} hasta hoy · proyección ~${projection}`
                  : `${monthLabel(m.month)}: ${Number(m.bookings)} reservas`,
              };
            })}
          />
        </Box>
        <Box title="Reservas por profesional activa" caption="Cuántas reservas le tocan, en promedio, a cada una.">
          <BarChart
            label="Reservas por profesional"
            data={perPro}
            format={(v) => v.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
          />
          {firstWithData && lastClosed && lastClosed.value < firstWithData.value * 0.7 ? (
            <Insight>
              <b>La red crece más rápido que la demanda.</b> En {firstWithData.label.toLowerCase()} a
              cada profesional le tocaban {firstWithData.value.toLocaleString("es-AR")} reservas; en{" "}
              {lastClosed.label.toLowerCase()}, {lastClosed.value.toLocaleString("es-AR")}. Hace falta
              traer pacientes (Google, Instagram), no solo sumar profesionales.
            </Insight>
          ) : null}
        </Box>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Box title="Dónde está la red" caption="Profesionales activas por provincia">
          <div className="grid gap-2">
            {byProvince.slice(0, 10).map(([name, n]) => (
              <div key={name} className="grid grid-cols-[130px_1fr_28px] items-center gap-2.5 text-[13.5px]">
                <span className="truncate">{name}</span>
                <div className="h-2.5 rounded-md bg-[#F3EFE7]">
                  <div className="h-full rounded-md bg-primary" style={{ width: `${(n / maxProvince) * 100}%` }} />
                </div>
                <b className="text-right text-primary">{n}</b>
              </div>
            ))}
          </div>
        </Box>
        <Box title="Visitas y búsquedas" caption="Desde que la web nueva mide: sin datos personales.">
          {measuring ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-[#F3EFE7] p-3">
                  <b className="block text-2xl text-primary">{homeViews.toLocaleString("es-AR")}</b>
                  <small className="text-muted-foreground">visitas al inicio este mes</small>
                </div>
                <div className="rounded-2xl bg-[#F3EFE7] p-3">
                  <b className="block text-2xl text-primary">{views30.toLocaleString("es-AR")}</b>
                  <small className="text-muted-foreground">perfiles abiertos (30 días)</small>
                </div>
                <div className="rounded-2xl bg-[#F3EFE7] p-3">
                  <b className="block text-2xl text-primary">
                    {views30 ? `${Math.round((bookings30 / views30) * 100)}%` : "—"}
                  </b>
                  <small className="text-muted-foreground">de perfiles abiertos terminan en reserva</small>
                </div>
              </div>
              {topSearches.length > 0 && (
                <div className="mt-4 grid gap-3">
                  <h3 className="text-[14px] font-bold text-primary">Qué buscan (últimos 30 días)</h3>
                  {topSearches.map(([key, uses]) => (
                    <div key={key} className="text-[13.5px]">
                      <span className="font-semibold text-primary">{FILTER_NAMES[key] ?? key}: </span>
                      {uses
                        .slice(0, 4)
                        .map((u) => `${VALUE_NAMES[u.filter_value] ?? u.filter_value} (${u.uses})`)
                        .join(" · ")}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-[14.5px] text-muted-foreground">
              Todavía no hay datos. Desde que se publique la web nueva se cuentan las visitas al inicio,
              los perfiles que se abren y qué filtros usa la gente, sin guardar quién es.
            </p>
          )}
        </Box>
      </div>
    </div>
  );
}
