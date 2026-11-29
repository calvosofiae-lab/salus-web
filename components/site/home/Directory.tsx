"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/site/icons";
import { ProCard } from "@/components/site/home/ProCard";
import {
  ModeIcon,
  bookingHref,
  modeClass,
  modeTitle,
} from "@/components/site/home/SlotChip";
import {
  dayParts,
  featuredLabel,
  formatFee,
  hourOf,
  isFeatured,
  orientationLabel,
  placeOf,
  proTitle,
} from "@/features/site/lib/format";
import type { SiteFilters } from "@/features/site/lib/filters";
import type { SitePro, SiteSlot } from "@/features/site/types";

const PAGE = 12;

const QUICK: [string, string][] = [
  ["all", "Todas"],
  ["presencial", "Presencial"],
  ["Psicoanálisis", "Psicoanálisis"],
  ["Cognitivo conductual", "Cognitivo conductual"],
  ["Psicología integrativa", "Integrativa"],
  ["Conductual contextual", "Conductual contextual"],
  ["Sistémica", "Sistémica"],
  ["Gestalt", "Gestáltica"],
  ["psiquiatria", "Psiquiatría"],
  ["os", "Obra social o reintegro"],
];

const FILTER_LABELS: Partial<
  Record<keyof SiteFilters, (f: SiteFilters) => string>
> = {
  q: (f) => (f.q.trim() ? `“${f.q.trim()}”` : ""),
  reason: (f) => f.reason,
  profession: (f) =>
    ({ psicologo: "Psicología", psiquiatra: "Psiquiatría", "": "" })[
      f.profession
    ],
  modality: (f) =>
    ({ virtual: "Virtual", presencial: "Presencial", "": "" })[f.modality],
  province: (f) => (f.province ? `En ${f.province}` : ""),
  coverage: (f) => (f.coverage ? "Obra social o reintegro" : ""),
  gender: (f) =>
    ({ mujer: "Profesional mujer", hombre: "Profesional hombre", "": "" })[
      f.gender
    ],
};

export function Directory({
  list,
  slots,
  days,
  filters,
  setFilter,
}: {
  list: SitePro[];
  slots: Record<string, SiteSlot[]>;
  days: string[];
  filters: SiteFilters;
  setFilter: <K extends keyof SiteFilters>(
    key: K,
    value: SiteFilters[K],
  ) => void;
}) {
  const [view, setView] = useState<"pros" | "turnos">("pros");
  const [shown, setShown] = useState(PAGE);
  const [lastKey, setLastKey] = useState("");

  // Al cambiar los filtros se vuelve a mostrar la primera tanda.
  const key = JSON.stringify(filters);
  if (key !== lastKey) {
    setLastKey(key);
    setShown(PAGE);
  }

  const active = (Object.keys(FILTER_LABELS) as (keyof SiteFilters)[])
    .map((k) => [k, FILTER_LABELS[k]!(filters)] as const)
    .filter(([, label]) => label);

  const rest = list.length - shown;

  return (
    <section
      className="sec"
      id="profesionales"
      style={{ background: "#F3EFE7" }}
    >
      <div className="wrap">
        <div className="sec-head">
          <span className="eyebrow">Profesionales</span>
          <h2>Conocé a la red</h2>
          <p className="lead">
            Cada perfil muestra cómo trabaja, su matrícula y el valor de la
            sesión. Tocá una tarjeta para ver más y reservar.
          </p>
        </div>

        <div className="viewtog" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={view === "pros"}
            className={view === "pros" ? "on" : ""}
            onClick={() => setView("pros")}
          >
            <Icon name="i-users" />
            Profesionales
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "turnos"}
            className={view === "turnos" ? "on" : ""}
            onClick={() => setView("turnos")}
          >
            <Icon name="i-cal" />
            Turnos disponibles
          </button>
        </div>

        {view === "pros" && (
          <div className="dir-bar">
            <div className="seg">
              {QUICK.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={filters.quick === value ? "on" : ""}
                  aria-pressed={filters.quick === value}
                  onClick={() => setFilter("quick", value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="count">
              <b>{list.length}</b>{" "}
              {list.length === 1 ? "profesional" : "profesionales"}
            </span>
          </div>
        )}

        {active.length > 0 && (
          <div className="active-filters">
            {active.map(([k, label]) => (
              <button
                key={k}
                type="button"
                className="af"
                onClick={() => {
                  setFilter(k, "" as never);
                  if (k === "modality") setFilter("province", "");
                }}
              >
                {label} <span aria-hidden="true">×</span>
                <span className="sr-only">(quitar filtro)</span>
              </button>
            ))}
          </div>
        )}

        {view === "pros" ? (
          <>
            <div className="grid">
              {list.length ? (
                list
                  .slice(0, shown)
                  .map((p) => (
                    <ProCard key={p.id} pro={p} slots={slots[p.id] ?? []} />
                  ))
              ) : (
                <div className="empty">
                  No encontramos profesionales con esos filtros. Probá sacando
                  alguno.
                </div>
              )}
            </div>
            {rest > 0 && (
              <div className="more-wrap">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setShown((s) => s + PAGE)}
                >
                  Ver más profesionales ({rest})
                </button>
              </div>
            )}
          </>
        ) : (
          <NetworkAgenda
            list={list}
            slots={slots}
            days={days}
            initialProvince={filters.province}
          />
        )}

        <p className="dir-note">
          Atención independiente bajo matrícula profesional habilitante.
        </p>
      </div>
    </section>
  );
}

type Mode = "" | "virtual" | "presencial";

function fitsMode(s: SiteSlot, m: Mode) {
  return !m || s.modality === m || s.modality === "ambas";
}

// "Turnos disponibles": todos los horarios libres de la red para un día, con los filtros de
// arriba aplicados.
function NetworkAgenda({
  list,
  slots,
  days,
  initialProvince,
}: {
  list: SitePro[];
  slots: Record<string, SiteSlot[]>;
  days: string[];
  initialProvince: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialProvince ? "presencial" : "");
  const [picked, setPicked] = useState<string | null>(null);
  // Para presencial hay que elegir dónde: nadie viaja de provincia para una sesión.
  const [province, setProvince] = useState(initialProvince);
  const [city, setCity] = useState("");

  const pool = useMemo(
    () =>
      list.flatMap((p) => (slots[p.id] ?? []).map((s) => ({ ...s, pro: p }))),
    [list, slots],
  );

  // Provincias y ciudades con turnos presenciales libres, con la cantidad de profesionales.
  const places = useMemo(() => {
    const byProvince = new Map<
      string,
      { pros: Set<string>; cities: Map<string, Set<string>> }
    >();
    for (const s of pool) {
      if (!fitsMode(s, "presencial") || !s.pro.province) continue;
      const entry = byProvince.get(s.pro.province) ?? {
        pros: new Set(),
        cities: new Map(),
      };
      entry.pros.add(s.pro.id);
      if (
        s.pro.city &&
        s.pro.city !== s.pro.province &&
        s.pro.city !== "General"
      ) {
        const c = entry.cities.get(s.pro.city) ?? new Set<string>();
        c.add(s.pro.id);
        entry.cities.set(s.pro.city, c);
      }
      byProvince.set(s.pro.province, entry);
    }
    return byProvince;
  }, [pool]);
  const provinceList = [...places.entries()].sort((a, b) =>
    a[0].localeCompare(b[0], "es"),
  );
  const cityList = province
    ? [...(places.get(province)?.cities.entries() ?? [])].sort((a, b) =>
        a[0].localeCompare(b[0], "es"),
      )
    : [];
  const needsPlace = mode === "presencial" && !province;

  const inScope = (s: SiteSlot & { pro: SitePro }) =>
    fitsMode(s, mode) &&
    (mode !== "presencial" ||
      (s.pro.province === province && (!city || s.pro.city === city)));

  const counts = days.map((d) =>
    needsPlace ? 0 : pool.filter((s) => s.date === d && inScope(s)).length,
  );
  const total = counts.reduce((a, b) => a + b, 0);
  const firstWithSlots = days[counts.findIndex((c) => c > 0)] ?? days[0];
  const day =
    picked && counts[days.indexOf(picked)] > 0 ? picked : firstWithSlots;

  const daySlots = pool
    .filter((s) => s.date === day && inScope(s))
    .sort(
      (a, b) =>
        a.time.localeCompare(b.time) ||
        Number(isFeatured(b.pro)) - Number(isFeatured(a.pro)),
    );
  const blocks: [string, (s: SiteSlot) => boolean][] = [
    ["Mañana", (s) => hourOf(s.time) < 12],
    ["Tarde", (s) => hourOf(s.time) >= 12 && hourOf(s.time) < 18],
    ["Noche", (s) => hourOf(s.time) >= 18],
  ];

  return (
    <div>
      <div className="ag-top">
        <div className="modtabs">
          <button
            type="button"
            className={mode === "" ? "on" : ""}
            onClick={() => setMode("")}
          >
            Todos
          </button>
          <button
            type="button"
            className={mode === "virtual" ? "on" : ""}
            onClick={() => setMode("virtual")}
          >
            <Icon name="i-video" />
            Virtual
          </button>
          <button
            type="button"
            className={mode === "presencial" ? "on" : ""}
            onClick={() => setMode("presencial")}
          >
            <Icon name="i-pin" />
            Presencial
          </button>
        </div>
        {!needsPlace && (
          <span className="count">
            <b>{total}</b> {total === 1 ? "turno libre" : "turnos libres"} en los próximos {days.length} días
          </span>
        )}
      </div>
      {mode === "presencial" && (
        <div className="ag-place">
          <label>
            ¿Dónde querés ir a consulta?
            <select
              value={province}
              onChange={(e) => {
                setProvince(e.target.value);
                setCity("");
                setPicked(null);
              }}
            >
              <option value="">Elegí una provincia</option>
              {provinceList.map(([name, info]) => (
                <option key={name} value={name}>
                  {name} ({info.pros.size})
                </option>
              ))}
            </select>
          </label>
          {cityList.length > 1 && (
            <label>
              Ciudad
              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPicked(null);
                }}
              >
                <option value="">Toda la provincia</option>
                {cityList.map(([name, ids]) => (
                  <option key={name} value={name}>
                    {name} ({ids.size})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {needsPlace ? (
        <div className="empty">
          Elegí la provincia donde querés ir a consulta y te mostramos los
          turnos presenciales de ahí.
        </div>
      ) : (
        <>
          <div className="days">
            {days.map((d, i) => {
              const { dow, day: n } = dayParts(d);
              return (
                <button
                  key={d}
                  type="button"
                  className={`day${d === day ? " on" : ""}`}
                  disabled={!counts[i]}
                  onClick={() => setPicked(d)}
                >
                  <small>{i === 0 ? "Hoy" : dow}</small>
                  <b>{n}</b>
                  <i>{counts[i]} {counts[i] === 1 ? "libre" : "libres"}</i>
                </button>
              );
            })}
          </div>
          {daySlots.length ? (
            blocks.map(([title, fits]) => {
              const rows = daySlots.filter(fits);
              if (!rows.length) return null;
              return (
                <div className="tblock" key={title}>
                  <h4>
                    {title} · {rows.length}
                  </h4>
                  <div className="arows">
                    {rows.map((s) => {
                      const p = s.pro;
                      const shownMode = mode || s.modality;
                      const href = bookingHref(p.id, s, mode || undefined);
                      const dest = featuredLabel(p);
                      return (
                        <div
                          key={`${p.id}-${s.time}`}
                          className="arow"
                          tabIndex={0}
                          role="link"
                          aria-label={`Reservar con ${p.name} a las ${s.time}`}
                          onClick={() => router.push(href)}
                          onKeyDown={(e) =>
                            e.key === "Enter" && router.push(href)
                          }
                        >
                          <span className="t">{s.time}</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.photo} alt="" />
                          <span className="nm">
                            <b>
                              {p.name}
                              {dest && (
                                <span
                                  className="badge-dest"
                                  style={{
                                    margin: "0 0 0 4px",
                                    verticalAlign: 2,
                                  }}
                                >
                                  {dest}
                                </span>
                              )}
                            </b>
                            <small>
                              <span
                                className={`ns ${modeClass(shownMode)}`}
                                style={{
                                  padding: "2px 7px",
                                  fontSize: 11.5,
                                  cursor: "inherit",
                                }}
                              >
                                <ModeIcon modality={shownMode} />
                                {modeTitle(shownMode)}
                              </span>{" "}
                              {shownMode !== "virtual" && placeOf(p)
                                ? `${placeOf(p)} · `
                                : ""}
                              {p.orientations[0]
                                ? orientationLabel(p.orientations[0])
                                : proTitle(p)}
                            </small>
                          </span>
                          <span className="pr">{formatFee(p.fee)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty">No hay turnos con esos filtros ese día.</div>
          )}
        </>
      )}
    </div>
  );
}
