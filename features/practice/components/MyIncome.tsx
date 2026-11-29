"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart, Box, Insight, Kpi } from "@/features/admin/components/analytics/BarChart";
import { getMyIncome, type MyIncomeMonth } from "@/repositories/myPracticeRepository";
import { isoToday, money, monthLong, monthShort } from "@/features/practice/lib/dates";

const MONTHS_BACK = 6;
const MONTHS_AHEAD = 2;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "Mis ingresos": cuánto le viene generando la agenda de SALUS a la profesional, mes a mes, con
// los meses que vienen según los turnos ya reservados. Es una estimación con su valor de
// consulta actual: lo dice la pantalla.
export function MyIncome({ fee, firstName }: { fee: number | null; firstName: string }) {
  const [rows, setRows] = useState<MyIncomeMonth[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    getMyIncome(MONTHS_BACK, MONTHS_AHEAD)
      .then(setRows)
      .catch((e) => {
        console.error(e);
        setFailed(e?.message?.includes("no está activada") ? "off" : "error");
      });
  }, []);

  const header = (
    <div>
      <h1 className="text-2xl font-semibold text-brand-navy">Mis ingresos</h1>
      <p className="text-sm text-muted-foreground">
        Lo que te viene generando tu agenda en SALUS, mes a mes, y lo que ya tenés reservado para los
        próximos meses. Solo lo ves vos.
      </p>
    </div>
  );

  if (failed === "off") {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <p className="text-sm text-muted-foreground">Esta sección no está disponible por ahora.</p>
      </div>
    );
  }
  if (failed) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <p className="text-sm text-[#B4534A]">No pudimos cargar tus datos. Recargá la página.</p>
      </div>
    );
  }
  if (!rows) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <p className="text-sm text-muted-foreground">Cargando…</p>
      </div>
    );
  }

  const hasFee = fee != null && fee > 0;
  const f = hasFee ? fee : 0;
  const curMonth = isoToday().slice(0, 8) + "01";
  const ci = Math.max(0, rows.findIndex((r) => r.month === curMonth));
  const cur = rows[ci];
  const prev = ci > 0 ? rows[ci - 1] : null;
  const past = rows.slice(0, ci + 1);
  const future = rows.slice(ci + 1);

  const sessions = (r: MyIncomeMonth) => r.done + r.unmarked;
  const curDone = sessions(cur);
  const curExpected = curDone + cur.upcoming;
  const prevDone = prev ? sessions(prev) : 0;
  const futureBooked = future.reduce((s, r) => s + r.upcoming, 0);
  const pastSessions = past.reduce((s, r) => s + sessions(r), 0);
  const unmarked = past.reduce((s, r) => s + r.unmarked, 0);
  const fmt = (n: number) => (hasFee ? money(n * f) : `${n} ${n === 1 ? "sesión" : "sesiones"}`);

  // Comparación con el mes anterior completo: se usa lo hecho más lo ya reservado de este mes, y
  // la tarjeta lo dice así ("con lo reservado").
  const expectedPct = prev && prevDone > 0 ? Math.round(((curExpected - prevDone) / prevDone) * 100) : null;
  const expectedNote =
    cur.upcoming > 0
      ? `con lo reservado llegás a ${fmt(curExpected)}${expectedPct != null && prev ? ` (${expectedPct >= 0 ? "+" : ""}${expectedPct}% vs. ${monthLong(prev.month)})` : ""}`
      : prev
        ? `${monthLong(prev.month)}: ${fmt(prevDone)}`
        : undefined;
  const viewsTrend =
    prev && prev.profile_views > 0
      ? (() => {
          const pct = Math.round(((cur.profile_views - prev.profile_views) / prev.profile_views) * 100);
          return { text: `${pct >= 0 ? "+" : ""}${pct}%`, good: pct >= 0 };
        })()
      : null;

  const bars = rows.map((r, k) => {
    const done = sessions(r);
    const value = (k <= ci ? done : 0) * (hasFee ? f : 1);
    const projection = k >= ci && r.upcoming > 0 ? (done + r.upcoming) * (hasFee ? f : 1) : undefined;
    const label = monthShort(r.month);
    const tip =
      k < ci
        ? `${monthLong(r.month)}: ${fmt(done)}`
        : k === ci
          ? `${monthLong(r.month)}: ${fmt(done)} hasta hoy${r.upcoming ? ` + ${fmt(r.upcoming)} reservado` : ""}`
          : `${monthLong(r.month)}: ${fmt(r.upcoming)} ya reservado`;
    return { label, value, projection, tip };
  });

  const best = past.reduce((b, r) => (sessions(r) > sessions(b) ? r : b), past[0]);
  const message =
    curExpected > prevDone && prevDone > 0
      ? `¡Vas muy bien, ${firstName}! Si se hacen los turnos que ya tenés reservados, ${monthLong(cur.month)} supera a ${monthLong(prev!.month)}.`
      : curDone > 0 && best && best.month === cur.month
        ? `¡${cap(monthLong(cur.month))} es tu mejor mes en SALUS hasta ahora!`
        : curDone > 0
          ? `Este mes ya llevás ${curDone} ${curDone === 1 ? "sesión" : "sesiones"} con pacientes de tu agenda en SALUS.`
          : `Tener tus franjas cargadas y el perfil completo ayuda a que más pacientes te encuentren.`;

  return (
    <div className="flex flex-col gap-5">
      {header}

      {!hasFee && (
        <div className="rounded-2xl bg-[#FFFBF3] p-4 text-[14px] ring-1 ring-[#EBD3A3]">
          Tu valor de consulta no está cargado, así que te mostramos sesiones en vez de montos.{" "}
          <Link href="/profesional/perfil" className="font-bold text-primary underline">
            Cargalo en Mi perfil
          </Link>{" "}
          para ver tus ingresos.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          title={`${cap(monthLong(cur.month))} hasta hoy`}
          value={fmt(curDone)}
          note={expectedNote}
        />
        <Kpi
          title="Ya reservado para los próximos meses"
          value={fmt(futureBooked)}
          note={`${futureBooked} ${futureBooked === 1 ? "turno" : "turnos"}`}
        />
        <Kpi
          title={`Últimos ${MONTHS_BACK} meses`}
          value={fmt(pastSessions)}
          note={`${pastSessions} ${pastSessions === 1 ? "sesión" : "sesiones"}`}
        />
        <Kpi
          title="Visitas a tu perfil este mes"
          value={cur.profile_views.toLocaleString("es-AR")}
          trend={viewsTrend}
          note={prev ? `vs. ${monthLong(prev.month)}` : undefined}
        />
      </div>

      <Box
        title={hasFee ? "Ingresos estimados por mes" : "Sesiones por mes"}
        caption="La barra punteada suma los turnos que ya están reservados."
      >
        <BarChart
          data={bars}
          label={hasFee ? "Ingresos estimados por mes" : "Sesiones por mes"}
          showValues={!hasFee}
          format={(v) => (hasFee ? (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`) : v.toLocaleString("es-AR"))}
        />
        <Insight>
          {message}
          {unmarked > 0 && (
            <>
              {" "}
              Tenés {unmarked} {unmarked === 1 ? "turno pasado" : "turnos pasados"} sin marcar: marcalos como
              realizados en{" "}
              <Link href="/profesional/turnos" className="font-bold underline">
                Agenda
              </Link>{" "}
              y a tus pacientes les llega la encuesta para dejarte una reseña.
            </>
          )}
        </Insight>
      </Box>

      <Box title="Mes a mes">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[14px]">
            <thead className="text-[12.5px] text-muted-foreground">
              <tr>
                <th className="py-2 pr-3 font-semibold">Mes</th>
                <th className="py-2 pr-3 font-semibold">Sesiones</th>
                <th className="py-2 pr-3 font-semibold">Reservados</th>
                <th className="py-2 pr-3 font-semibold">Ausencias</th>
                <th className="py-2 pr-3 font-semibold">Cancelados</th>
                <th className="py-2 pr-3 font-semibold">Pacientes nuevos</th>
                {hasFee && <th className="py-2 font-semibold">Estimado</th>}
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => {
                const isFuture = r.month > curMonth;
                return (
                  <tr key={r.month} className="border-t border-[#EFEAE1]">
                    <td className="py-2 pr-3 font-bold text-primary">
                      {cap(monthLong(r.month))} {r.month.slice(0, 4)}
                      {r.month === curMonth && <span className="ml-1 font-normal text-muted-foreground">(en curso)</span>}
                    </td>
                    <td className="py-2 pr-3">{isFuture ? "—" : sessions(r)}</td>
                    <td className="py-2 pr-3">{r.upcoming || "—"}</td>
                    <td className="py-2 pr-3">{r.no_shows || "—"}</td>
                    <td className="py-2 pr-3">{r.cancelled || "—"}</td>
                    <td className="py-2 pr-3">{r.new_patients || "—"}</td>
                    {hasFee && (
                      <td className="py-2 font-bold text-[#2f5f52]">{money((sessions(r) + r.upcoming) * f)}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-muted-foreground">
          {hasFee ? `Estimado con tu valor de consulta actual (${money(f)}). ` : ""}
          Cuenta las sesiones realizadas y los turnos pasados que no marcaste como ausencia o cancelación. No
          incluye pagos fuera de la web ni obras sociales, y no reemplaza tu registro contable.
        </p>
      </Box>
    </div>
  );
}
