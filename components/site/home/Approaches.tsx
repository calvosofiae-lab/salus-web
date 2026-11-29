"use client";

import { useState } from "react";
import Link from "next/link";
import { APPROACHES } from "@/components/site/HomeSections";
import {
  attendsInPerson,
  hasCoverage,
  orientationLabel,
  placeOf,
  proTitle,
} from "@/features/site/lib/format";
import type { SitePro } from "@/features/site/types";

type Answers = { mod?: string; place?: string; ap?: string; re?: string };
type Key = keyof Answers;

const CHOICES: Record<Exclude<Key, "place">, { title: string; options: [string, string, string?][] }> = {
  mod: {
    title: "¿Cómo preferís hacer las sesiones?",
    options: [
      ["virtual", "Virtual", "desde casa"],
      ["presencial", "Presencial", "en consultorio"],
      ["", "Me da igual"],
    ],
  },
  ap: {
    title: "¿Qué tipo de espacio buscás?",
    options: [
      ["Psicoanálisis", "Hablar y entender mi historia", "psicoanálisis"],
      ["Cognitivo conductual", "Herramientas concretas", "cognitivo conductual"],
      ["Psicología integrativa", "Un poco de todo", "integrativa"],
      ["Conductual contextual", "Manejar emociones intensas", "ACT y DBT"],
      ["Sistémica", "Mirar mis vínculos y mi familia", "sistémica"],
      ["Gestalt", "Conectar con lo que siento ahora", "gestáltica"],
      ["", "No sé, recomendame"],
    ],
  },
  re: {
    title: "¿Necesitás factura para reintegro?",
    options: [
      ["re", "Sí, de mi prepaga u obra social"],
      ["", "No, particular"],
    ],
  },
};

// Si busca presencial (o le da igual) se pregunta dónde vive: nadie viaja de provincia para ir
// a sesión. Solo virtual no lo necesita.
const stepsFor = (a: Answers): Key[] =>
  a.mod === "virtual" ? ["mod", "ap", "re"] : ["mod", "place", "ap", "re"];

// Quién puede atenderla según modalidad y lugar.
function reachable(p: SitePro, a: Answers): boolean {
  const online = p.modality.includes("virtual");
  const inPlace = attendsInPerson(p) && (!a.place || p.province === a.place);
  if (a.mod === "virtual") return online;
  if (a.mod === "presencial") return inPlace;
  return online || inPlace;
}

// Coincidencias con lo que pidió (enfoque y reintegro). No guarda nada: solo ordena la lista
// que ya está en pantalla.
function matchesOf(p: SitePro, a: Answers) {
  const asked = [a.ap, a.re].filter(Boolean).length;
  let hits = 0;
  if (a.ap && p.orientations.includes(a.ap)) hits++;
  if (a.re === "re" && hasCoverage(p)) hits++;
  return { hits, asked };
}

function Matcher({ pros }: { pros: SitePro[] }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [placeDraft, setPlaceDraft] = useState("");

  const steps = stepsFor(answers);
  const done = index >= steps.length;
  const current = steps[index];
  const provinces = [...new Set(pros.filter(attendsInPerson).map((p) => p.province).filter(Boolean))]
    .sort((x, y) => String(x).localeCompare(String(y), "es")) as string[];

  const answer = (key: Key, value: string) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    setIndex(stepsFor(next).indexOf(key) + 1);
  };

  const pool = pros.filter((p) => reachable(p, answers));
  const results = done
    ? pool
        .map((p) => ({ p, ...matchesOf(p, answers) }))
        .sort((x, y) => y.hits - x.hits || y.p.reviewCount - x.p.reviewCount)
        .slice(0, 3)
    : [];
  const placeText = answers.place ? ` en ${answers.place}` : "";

  return (
    <div className="matcher">
      <span className="eyebrow">Te ayudamos a elegir</span>
      <h3>Unas preguntas, tus mejores opciones</h3>
      <p className="sub">Menos de un minuto. No guardamos tus respuestas.</p>
      <div className="progress">
        <i style={{ width: `${Math.min(100, ((index + 1) / (steps.length + 1)) * 100)}%` }} />
      </div>

      {(["mod", "ap", "re"] as const).map((key) => (
        <div key={key} className={`q${!done && current === key ? " on" : ""}`}>
          <h4>{CHOICES[key].title}</h4>
          <div className="opts">
            {CHOICES[key].options.map(([value, label, small]) => (
              <button key={label} type="button" className="opt" onClick={() => answer(key, value)}>
                {label} {small && <small>{small}</small>}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div className={`q${!done && current === "place" ? " on" : ""}`}>
        <h4>¿En qué provincia te queda cómodo ir a consulta?</h4>
        <div className="opts">
          <select
            className="opt"
            aria-label="Provincia"
            value={placeDraft}
            onChange={(e) => setPlaceDraft(e.target.value)}
          >
            <option value="">Elegí una provincia</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="opt"
            disabled={!placeDraft}
            onClick={() => answer("place", placeDraft)}
          >
            Seguir
          </button>
          {answers.mod !== "presencial" && (
            <button
              type="button"
              className="opt"
              onClick={() => {
                const next = { ...answers, mod: "virtual", place: "" };
                setAnswers(next);
                setIndex(stepsFor(next).indexOf("mod") + 1);
              }}
            >
              Mejor solo virtual
            </button>
          )}
        </div>
      </div>

      <div className={`q${done ? " on" : ""}`}>
        <h4>Te pueden interesar</h4>
        {results.length === 0 ? (
          <p className="sub">
            No encontramos profesionales presenciales{placeText}. Probá con virtual: atienden desde
            cualquier lugar.
          </p>
        ) : (
          <div className="results">
            {results.map(({ p, hits, asked }) => (
              <Link key={p.id} href={`/profesionales/${p.id}`} className="res">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.photo} alt="" />
                <div>
                  <b>{p.name}</b>
                  <small>
                    {p.orientations[0] ? orientationLabel(p.orientations[0]) : proTitle(p)} ·{" "}
                    {attendsInPerson(p) && placeOf(p) && answers.mod !== "virtual" && (!answers.place || p.province === answers.place)
                      ? placeOf(p)
                      : "Virtual"}
                    {hasCoverage(p) ? " · Obra social o reintegro" : ""}
                  </small>
                </div>
                {asked > 0 && (
                  <span className="pct" title="Coincidencias con lo que buscás">
                    {hits}/{asked}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
        <button
          type="button"
          className="again"
          onClick={() => {
            setIndex(0);
            setAnswers({});
            setPlaceDraft("");
          }}
        >
          Volver a empezar
        </button>
      </div>
    </div>
  );
}

export function Approaches({ pros }: { pros: SitePro[] }) {
  return (
    <section className="sec" id="enfoques">
      <div className="wrap">
        <div className="sec-head">
          <span className="eyebrow">Enfoques terapéuticos</span>
          <h2>
            ¿Psicoanálisis, cognitivo conductual…?{" "}
            <span className="serif" style={{ color: "var(--sage)" }}>
              Te lo contamos simple
            </span>
          </h2>
        </div>
        <div className="appr-grid">
          <div>
            <div className="appr-list">
              {APPROACHES.map((a, i) => (
                <details key={a.key} className="appr" open={i === 0}>
                  <summary>
                    <span className="swatch" style={{ background: a.color }} />
                    <h3>{a.title}</h3>
                    <span className="pm">+</span>
                  </summary>
                  <div className="body">{a.body}</div>
                </details>
              ))}
            </div>
            <div className="quote">
              <span className="serif">No hay un enfoque mejor que otro.</span>Lo que más ayuda es
              sentirte cómoda o cómodo con quien te acompaña. Por eso cada perfil cuenta cómo
              trabaja, en sus propias palabras.
            </div>
          </div>
          <Matcher pros={pros} />
        </div>
      </div>
    </section>
  );
}
