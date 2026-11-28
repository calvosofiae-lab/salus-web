"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/site/icons";
import { CONSULTATION_REASONS } from "@/features/professionals/constants";
import { attendsInPerson } from "@/features/site/lib/format";
import type { SiteFilters } from "@/features/site/lib/filters";
import type { SitePro } from "@/features/site/types";

const ORBIT = 8;
const QUICK_REASONS: [string, string][] = [
  ["Adultos", "Adultos general"],
  ["Adolescentes", "Adolescentes"],
  ["Pareja", "Pareja"],
  ["Infancias", "Psicología infantil"],
  ["Perinatal", "Perinatal (maternidad)"],
];

// Fotos de profesionales girando alrededor del logo. Solo se usan las que tienen foto propia.
function Orbit({ pros }: { pros: SitePro[] }) {
  const router = useRouter();
  // Si hay pocas con foto propia, se completa con el resto para no dejar la órbita vacía.
  const withPhoto = useMemo(() => {
    const real = pros.filter((p) => !p.photo.startsWith("/avatar-"));
    return real.length >= ORBIT ? real : [...real, ...pros.filter((p) => p.photo.startsWith("/avatar-"))];
  }, [pros]);
  const [shown, setShown] = useState<number[]>(() =>
    Array.from({ length: Math.min(ORBIT, withPhoto.length) }, (_, i) => i),
  );
  const [swapping, setSwapping] = useState<number | null>(null);
  const next = useRef(ORBIT);
  const tick = useRef(0);

  useEffect(() => {
    if (withPhoto.length <= ORBIT) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      const slot = (tick.current++ * 3) % ORBIT;
      const candidate = next.current++ % withPhoto.length;
      const img = new Image();
      img.src = withPhoto[candidate].photo;
      (img.decode ? img.decode() : Promise.resolve())
        .catch(() => {})
        .then(() => {
          setSwapping(slot);
          setTimeout(() => {
            setShown((prev) =>
              prev.includes(candidate) ? prev : prev.map((v, k) => (k === slot ? candidate : v)),
            );
            setSwapping(null);
          }, 450);
        });
    }, 2200);
    return () => clearInterval(id);
  }, [withPhoto]);

  const points = Array.from({ length: ORBIT }, (_, i) => {
    const a = (i / ORBIT) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + 42 * Math.cos(a), y: 50 + 42 * Math.sin(a) };
  });

  return (
    <div className="orbit-wrap" aria-hidden="false">
      <div className="ring">
        <svg className="lines" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="42" />
          {points.map((pt, i) => (
            <line key={i} x1="50" y1="50" x2={pt.x} y2={pt.y} />
          ))}
        </svg>
        {shown.map((idx, i) => {
          const p = withPhoto[idx];
          if (!p) return null;
          return (
            <button
              key={i}
              type="button"
              className={`av${swapping === i ? " swap" : ""}`}
              style={{ left: `${points[i].x}%`, top: `${points[i].y}%`, border: 0, background: "none", cursor: "pointer" }}
              title={p.name}
              aria-label={`Ver perfil de ${p.name}`}
              onClick={() => router.push(`/profesionales/${p.id}`)}
            >
              <div className="av-in">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.photo} alt="" />
              </div>
              <span className="ok">
                <Icon name="i-check" />
              </span>
            </button>
          );
        })}
      </div>
      <div className="core">
        <svg viewBox="-150 -150 300 300" aria-label="Logo SALUS" role="img">
          <g fill="none" stroke="#6FA595" strokeWidth="7" strokeLinecap="round">
            {[0, 90, 180, 270].map((r, k) => (
              <path
                key={r}
                className={`draw${k ? ` d${k + 1}` : ""}`}
                pathLength={1}
                d="M18,-100 Q46,-100 46,-72 L46,-64 Q46,-46 64,-46 L72,-46 Q100,-46 100,-18"
                transform={r ? `rotate(${r})` : undefined}
              />
            ))}
          </g>
          <path
            className="draw s"
            pathLength={1}
            d="M12,-94 C-44,-110 -72,-62 -42,-32 C-16,-6 46,4 43,46 C40,82 14,96 -4,98"
            fill="none"
            stroke="#1B2F48"
            strokeWidth="13"
            strokeLinecap="round"
          />
          <circle className="dot p1" cx="4" cy="-128" r="11" fill="#1B2F48" />
          <circle className="dot p2" cx="130" cy="2" r="11" fill="#1B2F48" />
          <circle className="dot p3" cx="0" cy="130" r="11" fill="#E2B05C" />
          <circle className="dot p4" cx="-130" cy="0" r="11" fill="#8FA57F" />
        </svg>
      </div>
      <div className="float f1">
        <span className="ic ic-sage">
          <Icon name="i-shield" />
        </span>
        <span>
          Matrícula verificada<small>Cada profesional, revisado</small>
        </span>
      </div>
      <div className="float f2">
        <span className="ic ic-gold">
          <Icon name="i-video" />
        </span>
        <span>
          Virtual y presencial<small>Desde donde estés</small>
        </span>
      </div>
      <div className="float f3">
        <span className="ic ic-navy">
          <Icon name="i-cal" />
        </span>
        <span>
          Turno en minutos<small>Contacto directo</small>
        </span>
      </div>
    </div>
  );
}

export function Hero({
  pros,
  filters,
  setFilter,
  onSearch,
}: {
  pros: SitePro[];
  filters: SiteFilters;
  setFilter: <K extends keyof SiteFilters>(key: K, value: SiteFilters[K]) => void;
  onSearch: () => void;
}) {
  const provinceCount = useMemo(
    () => new Set(pros.map((p) => p.province).filter((p) => p && p !== "CABA")).size,
    [pros],
  );
  const inPersonProvinces = useMemo(() => {
    const counts: Record<string, number> = {};
    pros.filter(attendsInPerson).forEach((p) => {
      if (p.province) counts[p.province] = (counts[p.province] ?? 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [pros]);

  return (
    <section className="hero">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="wrap hero-grid">
        <div>
          <span className="eyebrow">Red de profesionales de la salud mental</span>
          <h1>
            <span className="line">
              <span>Impulsamos</span>
            </span>
            <span className="line">
              <span>
                el <span className="serif">encuentro</span>
              </span>
            </span>
            <span className="line">
              <span>más importante.</span>
            </span>
          </h1>
          <p className="lead">
            <b style={{ color: "var(--navy)" }}>{pros.length}</b> psicólogas, psicólogos y
            psiquiatras matriculados, de CABA y{" "}
            <b style={{ color: "var(--navy)" }}>{provinceCount}</b> provincias. Encontrá el espacio
            terapéutico adecuado para vos y reservá tu primera sesión en minutos.
          </p>

          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              onSearch();
            }}
          >
            <div className="search-row">
              <Icon name="i-search" />
              <input
                type="text"
                aria-label="Buscar por nombre o enfoque"
                placeholder="Buscá por nombre o enfoque (ej.: psicoanálisis)"
                autoComplete="off"
                value={filters.q}
                onChange={(e) => setFilter("q", e.target.value)}
              />
              <button className="btn btn-sage" type="submit">
                <span>Buscar</span>
                <Icon name="i-arrow" />
              </button>
            </div>
            <div className="search-filters">
              <div className="field">
                <label htmlFor="f-mot">Motivo de consulta</label>
                <select
                  id="f-mot"
                  value={filters.reason}
                  onChange={(e) => setFilter("reason", e.target.value)}
                >
                  <option value="">Todos los motivos</option>
                  {CONSULTATION_REASONS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-esp">Especialidad</label>
                <select
                  id="f-esp"
                  value={filters.profession}
                  onChange={(e) => setFilter("profession", e.target.value as SiteFilters["profession"])}
                >
                  <option value="">Psicología y psiquiatría</option>
                  <option value="psicologo">Psicología</option>
                  <option value="psiquiatra">Psiquiatría</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-mod">Modalidad</label>
                <select
                  id="f-mod"
                  value={filters.modality}
                  onChange={(e) => {
                    const v = e.target.value as SiteFilters["modality"];
                    setFilter("modality", v);
                    if (v !== "presencial") setFilter("province", "");
                  }}
                >
                  <option value="">Virtual o presencial</option>
                  <option value="virtual">Virtual</option>
                  <option value="presencial">Presencial</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-cob">Cobertura</label>
                <select
                  id="f-cob"
                  value={filters.coverage}
                  onChange={(e) => setFilter("coverage", e.target.value as SiteFilters["coverage"])}
                >
                  <option value="">Todas</option>
                  <option value="os">Obra social o reintegro</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-gen">Género de la profesional</label>
                <select
                  id="f-gen"
                  value={filters.gender}
                  onChange={(e) => setFilter("gender", e.target.value as SiteFilters["gender"])}
                >
                  <option value="">Me da igual</option>
                  <option value="mujer">Mujer</option>
                  <option value="hombre">Hombre</option>
                </select>
              </div>
              {filters.modality === "presencial" && (
                <div className="field wide">
                  <label htmlFor="f-prov">¿Dónde querés ir a consulta?</label>
                  <select
                    id="f-prov"
                    value={filters.province}
                    onChange={(e) => setFilter("province", e.target.value)}
                  >
                    <option value="">Todas las provincias</option>
                    {inPersonProvinces.map(([name, n]) => (
                      <option key={name} value={name}>
                        {name} ({n})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </form>

          <div className="chips">
            <span className="lbl">Lo más buscado:</span>
            {QUICK_REASONS.map(([label, reason]) => (
              <button
                key={reason}
                type="button"
                className="chip"
                onClick={() => {
                  setFilter("reason", reason);
                  onSearch();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Orbit pros={pros} />
      </div>

      <div className="wrap trust">
        <div className="trust-grid">
          <div className="trust-item">
            <span className="ic ic-sage">
              <Icon name="i-shield" />
            </span>
            <div>
              <b>Matriculados</b>
              <span>Título habilitante y matrícula a la vista en cada perfil.</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="ic ic-gold">
              <Icon name="i-heart" />
            </span>
            <div>
              <b>{CONSULTATION_REASONS.length} motivos de consulta</b>
              <span>Infancias, pareja, TCA, perinatal, neurodivergencias y más.</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="ic ic-navy">
              <Icon name="i-receipt" />
            </span>
            <div>
              <b>Precio claro</b>
              <span>Ves el valor de la sesión y si hace reintegros antes de escribir.</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="ic ic-olive">
              <Icon name="i-chat" />
            </span>
            <div>
              <b>Contacto directo</b>
              <span>Hablás con la profesional, sin intermediarios.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
