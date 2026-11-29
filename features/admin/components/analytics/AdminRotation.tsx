"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BarChart, Box, Insight, Kpi } from "@/features/admin/components/analytics/BarChart";
import {
  HEALTH_CLASS,
  healthOf,
  isBoosted,
  isFeatured,
  isNewcomer,
  monthShort,
  profileIssues,
} from "@/features/admin/lib/professionalHealth";
import { getDefaultAvatar } from "@/lib/avatar";
import { buildWhatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import {
  getProfessionalStats,
  getSearchSettings,
  saveSearchSettings,
  setProfessionalBoost,
  type ProfessionalStat,
} from "@/repositories/adminStatsRepository";

const LEVEL_WORDS = {
  featured: ["Igual que el resto", "Un poco más", "Bastante más", "Mucho más"],
  newcomer: ["Sin empuje", "Un poco", "Bastante", "Mucho"],
};
const levelWord = (kind: keyof typeof LEVEL_WORDS, v: number) =>
  LEVEL_WORDS[kind][Math.min(3, Math.ceil(v / 3.4))];

const miniBtn =
  "rounded-full border-[1.5px] border-[#E6E1D8] bg-white px-3 py-1.5 text-[12.5px] font-bold text-primary hover:border-primary disabled:opacity-50";

function firstName(name: string) {
  return name.split(" ")[0];
}

function nudgeMessage(p: ProfessionalStat, issues: string[]) {
  const tips = issues.length
    ? `te sugerimos: ${issues.map((i) => i.toLowerCase()).join(", ")}`
    : "estamos trabajando para darle más visibilidad a tu perfil";
  return `Hola ${firstName(p.full_name)}, ¿cómo estás? Te escribimos de Salus. Para que te lleguen más pacientes desde la web, ${tips}. Cualquier duda nos escribís. ¡Gracias!`;
}

type SortKey = "name" | "plan" | "alta" | "l30" | "total" | "reviews" | "views" | "slots" | "state";

export function AdminRotation() {
  const [pros, setPros] = useState<ProfessionalStat[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState({ featured: 0, newcomer: 0 });
  const [saved, setSaved] = useState({ featured: 0, newcomer: 0 });
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"" | "dest" | "new" | "warn">("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "l30", dir: -1 });

  async function load() {
    try {
      const [p, s] = await Promise.all([getProfessionalStats(), getSearchSettings()]);
      setPros(p);
      if (s) {
        const v = { featured: s.featured_level, newcomer: s.newcomer_level };
        setLevels(v);
        setSaved(v);
      }
    } catch (e) {
      console.error("Rotación:", e);
      setError("No pudimos cargar los datos. Probá recargar la página.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const rows = useMemo(() => {
    if (!pros) return [];
    const q = query.trim().toLowerCase();
    const list = pros
      .map((p) => ({ p, health: healthOf(p), issues: profileIssues(p) }))
      .filter(
        ({ p, health }) =>
          (!q || p.full_name.toLowerCase().includes(q)) &&
          (!filter ||
            (filter === "dest" && isFeatured(p)) ||
            (filter === "new" && (isNewcomer(p) || isBoosted(p))) ||
            (filter === "warn" && (health[0] === "bad" || health[0] === "warn"))),
      );
    const val = (r: (typeof list)[number]): string | number => {
      switch (sort.key) {
        case "name": return r.p.full_name;
        case "plan": return isFeatured(r.p) ? 1 : 0;
        case "alta": return new Date(r.p.created_at).getTime();
        case "l30": return Number(r.p.bookings_30d);
        case "total": return Number(r.p.bookings_total);
        case "reviews": return r.p.review_count;
        case "views": return Number(r.p.profile_views_30d);
        case "slots": return Number(r.p.free_slots_7d);
        case "state": return r.health[1];
      }
    };
    return list.sort((a, b) => {
      const A = val(a);
      const B = val(b);
      return (typeof A === "string" ? A.localeCompare(String(B), "es") : A - Number(B)) * sort.dir;
    });
  }, [pros, query, filter, sort]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!pros) return <p className="text-sm text-muted-foreground">Cargando rotación…</p>;

  const byTotal = [...pros].sort((a, b) => Number(b.bookings_total) - Number(a.bookings_total));
  const total = byTotal.reduce((s, p) => s + Number(p.bookings_total), 0);
  const top10 = byTotal.slice(0, 10).reduce((s, p) => s + Number(p.bookings_total), 0);
  const withoutBookings = pros.filter((p) => Number(p.bookings_total) === 0);
  const emptyAgenda = pros.filter((p) => Number(p.free_slots_7d) === 0);
  const needPush = pros
    .filter((p) => Number(p.bookings_30d) === 0)
    .sort((a, b) => Number(a.bookings_total) - Number(b.bookings_total) || b.created_at.localeCompare(a.created_at));

  // Simulación de la maqueta: cuántas de las primeras 12 tarjetas serían de cada grupo.
  const nD = pros.filter(isFeatured).length;
  const nN = pros.filter((p) => (isNewcomer(p) || isBoosted(p)) && !isFeatured(p)).length;
  const nR = pros.length - nD - nN;
  const wD = 1 + 0.5 * levels.featured;
  const wN = 1 + 0.4 * levels.newcomer;
  const S = nD * wD + nN * wN + nR || 1;
  const simD = Math.round((12 * nD * wD) / S);
  const simN = Math.round((12 * nN * wN) / S);
  const simR = Math.max(0, 12 - simD - simN);
  const dirty = levels.featured !== saved.featured || levels.newcomer !== saved.newcomer;

  async function save() {
    setSaving("saving");
    try {
      await saveSearchSettings(levels.featured, levels.newcomer);
      setSaved(levels);
      setSaving("saved");
    } catch (e) {
      console.error(e);
      setSaving("error");
    }
  }

  async function toggleBoost(p: ProfessionalStat) {
    setBusy(p.professional_id);
    try {
      const until = isBoosted(p) ? null : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await setProfessionalBoost(p.professional_id, until);
      setPros((list) => list?.map((x) => (x.professional_id === p.professional_id ? { ...x, boost_until: until } : x)) ?? null);
    } catch (e) {
      console.error(e);
      alert("No se pudo cambiar el impulso. Probá de nuevo.");
    } finally {
      setBusy(null);
    }
  }

  const headers: [SortKey, string, boolean][] = [
    ["name", "Profesional", false],
    ["plan", "Plan", false],
    ["alta", "Alta", false],
    ["l30", "Reservas 30 días", true],
    ["total", "Total", true],
    ["reviews", "Reseñas", true],
    ["views", "Visitas 30 días", true],
    ["slots", "Turnos libres", true],
    ["state", "Estado", false],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-3xl font-bold text-primary">Rotación</h1>
        <p className="text-[15px] text-muted-foreground">
          Que nadie quede sin pacientes y que las destacadas reciban lo que pagan.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi
          title="Las 10 con más reservas"
          value={total ? `${Math.round((top10 / total) * 100)}%` : "—"}
          note="de todas las reservas"
        />
        <Kpi title="Sin ninguna reserva" value={String(withoutBookings.length)} note="desde que están en la web" />
        <Kpi title="Con agenda vacía" value={String(emptyAgenda.length)} note="no se les puede reservar esta semana" />
      </div>

      <Box
        title="Reservas por profesional desde el lanzamiento"
        caption="Cada barra es una profesional, de más a menos. Los puntos rojos no tuvieron ninguna. Pasá el mouse o tocá una barra para ver quién es."
      >
        <BarChart
          label="Reservas por profesional"
          height={200}
          showLabels={false}
          data={byTotal.map((p) => ({
            label: p.full_name,
            value: Number(p.bookings_total),
            bad: Number(p.bookings_total) === 0,
            tip: `${p.full_name}: ${Number(p.bookings_total)} reservas`,
          }))}
        />
        <div className="mt-2 flex gap-4 text-[12.5px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="inline-block size-2.5 rounded-sm bg-[#4D8172]" />
            Reservas
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block size-2.5 rounded-full bg-[#B4534A]" />
            Sin reservas
          </span>
        </div>
      </Box>

      <div className="grid gap-4 lg:grid-cols-2">
        <Box title="Necesitan un empujón" caption="Sin reservas en los últimos 30 días, con lo que conviene corregir.">
          {needPush.length === 0 ? (
            <p className="text-[14px] text-muted-foreground">Todas tuvieron al menos una reserva este mes.</p>
          ) : (
            <div className="grid max-h-[520px] gap-2 overflow-y-auto pr-1">
              {needPush.map((p) => {
                const issues = profileIssues(p);
                const wa = p.whatsapp
                  ? buildWhatsappLink(p.whatsapp, p.whatsapp_country, nudgeMessage(p, issues))
                  : null;
                return (
                  <div key={p.professional_id} className="grid grid-cols-[44px_1fr] gap-3 rounded-2xl bg-[#F3EFE7] p-3 sm:grid-cols-[44px_1fr_auto]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.photo_url || getDefaultAvatar(p.gender)}
                      alt=""
                      className="size-11 rounded-xl object-cover"
                    />
                    <div className="min-w-0">
                      <b className="block truncate text-[14.5px] text-primary">{p.full_name}</b>
                      <small className="block text-[12.5px] text-muted-foreground">
                        Alta {monthShort(p.created_at)} · {p.province || "sin provincia"} ·{" "}
                        {Number(p.bookings_total)} reservas en total
                      </small>
                      <small className="block text-[12.5px] text-foreground">
                        {issues.length ? issues.join(" · ") : "Perfil completo: necesita visibilidad"}
                      </small>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-start gap-1.5 sm:col-span-1 sm:flex-col sm:items-end">
                      {wa ? (
                        <a className={miniBtn} href={wa} target="_blank" rel="noreferrer">
                          Avisarle
                        </a>
                      ) : (
                        <span className="text-[12px] text-muted-foreground">Sin WhatsApp</span>
                      )}
                      <button
                        type="button"
                        className={cn(miniBtn, isBoosted(p) && "border-primary bg-primary text-white")}
                        disabled={busy === p.professional_id}
                        onClick={() => toggleBoost(p)}
                      >
                        {isBoosted(p) ? "Impulsada ✓" : "Impulsar 2 semanas"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Box>

        <Box title="Cómo ordena el buscador" caption="Quién aparece primero en el listado de la web. Los cambios se aplican al guardar.">
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-[14px] font-semibold text-primary">
              <span className="flex justify-between">
                Lugar para las destacadas
                <span className="font-normal text-muted-foreground">{levelWord("featured", levels.featured)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={10}
                value={levels.featured}
                onChange={(e) => {
                  setLevels({ ...levels, featured: Number(e.target.value) });
                  setSaving("idle");
                }}
                className="accent-[#4D8172]"
              />
            </label>
            <label className="grid gap-1.5 text-[14px] font-semibold text-primary">
              <span className="flex justify-between">
                Empuje a nuevas e impulsadas
                <span className="font-normal text-muted-foreground">{levelWord("newcomer", levels.newcomer)}</span>
              </span>
              <input
                type="range"
                min={0}
                max={10}
                value={levels.newcomer}
                onChange={(e) => {
                  setLevels({ ...levels, newcomer: Number(e.target.value) });
                  setSaving("idle");
                }}
                className="accent-[#4D8172]"
              />
            </label>
            <div className="flex h-9 overflow-hidden rounded-xl text-[13px] font-bold text-white">
              {[
                [simD, "#C9963F"],
                [simN, "#4D8172"],
                [simR, "#1B2F48"],
              ].map(([v, c]) =>
                Number(v) > 0 ? (
                  <div key={String(c)} className="grid place-items-center" style={{ flexGrow: Number(v), background: String(c) }}>
                    {v}
                  </div>
                ) : null,
              )}
            </div>
            <div className="flex flex-wrap gap-4 text-[12.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-[#C9963F]" />Destacadas</span>
              <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-[#4D8172]" />Nuevas e impulsadas</span>
              <span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-[#1B2F48]" />Resto</span>
            </div>
            <Insight>
              De las primeras 12 tarjetas, en promedio <b>{simD}</b> serían destacadas, <b>{simN}</b>{" "}
              nuevas o impulsadas y <b>{simR}</b> del resto. Además, quien ya tiene la agenda llena baja
              un poco, para que los turnos se repartan.
            </Insight>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={save}
                disabled={!dirty || saving === "saving"}
                className="rounded-full bg-primary px-5 py-2 text-[14px] font-bold text-white disabled:opacity-50"
              >
                {saving === "saving" ? "Guardando…" : "Guardar"}
              </button>
              {saving === "saved" && <span className="text-[13px] text-[#2f7d5b]">Guardado. La web ya ordena así.</span>}
              {saving === "error" && <span className="text-[13px] text-red-600">No se pudo guardar.</span>}
            </div>
          </div>
        </Box>
      </div>

      <Box title="Profesionales" caption={`${pros.length} activas · tocá un título para ordenar`}>
        <input
          type="search"
          placeholder="Buscar por nombre"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-2xl border border-border bg-white px-4 py-2.5 text-[15px]"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ["", "Todas"],
            ["dest", "Destacadas"],
            ["new", "Nuevas e impulsadas"],
            ["warn", "Con algo para corregir"],
          ].map(([k, t]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k as typeof filter)}
              className={cn(miniBtn, filter === k && "border-[#4D8172] bg-[#4D8172] text-white")}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[860px] text-[14px]">
            <thead>
              <tr className="border-b text-left text-[11.5px] uppercase tracking-wider text-muted-foreground">
                {headers.map(([key, label, numeric]) => (
                  <th
                    key={key}
                    className={cn("cursor-pointer select-none px-2 py-2 font-semibold", numeric && "text-right")}
                    onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : numeric ? -1 : 1 }))}
                    aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                  >
                    {label}
                    {sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, health, issues }) => (
                <tr key={p.professional_id} className="border-b last:border-0" title={issues.join(" · ")}>
                  <td className="px-2 py-2">
                    <Link
                      href={`/admin/profesionales/${p.professional_id}/editar`}
                      className="flex items-center gap-2.5 font-semibold text-primary hover:underline"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.photo_url || getDefaultAvatar(p.gender)} alt="" className="size-8 rounded-lg object-cover" />
                      {p.full_name}
                    </Link>
                  </td>
                  <td className="px-2 py-2">
                    {isFeatured(p) ? (
                      <span className="rounded-full bg-[#F4E8D3] px-2.5 py-1 text-[12px] font-bold text-[#7a5518]">
                        {p.is_featured_of_month ? "Destacada del mes" : "Destacada"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Estándar</span>
                    )}
                    {isBoosted(p) && (
                      <span className="ml-1 rounded-full bg-[#EEF4F1] px-2 py-1 text-[11px] font-bold text-[#2f5f52]">
                        Impulsada
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2">{monthShort(p.created_at)}</td>
                  <td className="px-2 py-2 text-right font-bold">{Number(p.bookings_30d)}</td>
                  <td className="px-2 py-2 text-right font-bold">{Number(p.bookings_total)}</td>
                  <td className="px-2 py-2 text-right">{p.review_count}</td>
                  <td className="px-2 py-2 text-right">{Number(p.profile_views_30d)}</td>
                  <td className="px-2 py-2 text-right">{Number(p.free_slots_7d)}</td>
                  <td className="px-2 py-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-bold", HEALTH_CLASS[health[0]])}>
                      {health[1]}
                    </span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={headers.length} className="py-8 text-center text-muted-foreground">
                    Sin resultados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Box>
    </div>
  );
}
