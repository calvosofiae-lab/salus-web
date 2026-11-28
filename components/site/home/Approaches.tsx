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

type Answers = { mod?: string; ap?: string; re?: string };

const QUESTIONS: { key: keyof Answers; title: string; options: [string, string, string?][] }[] = [
  {
    key: "mod",
    title: "¿Cómo preferís hacer las sesiones?",
    options: [
      ["virtual", "Virtual", "desde casa"],
      ["presencial", "Presencial", "en consultorio"],
      ["", "Me da igual"],
    ],
  },
  {
    key: "ap",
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
  {
    key: "re",
    title: "¿Necesitás factura para reintegro?",
    options: [
      ["re", "Sí, de mi prepaga u obra social"],
      ["", "No, particular"],
    ],
  },
];

// Puntaje de la maqueta: no guarda nada, solo ordena la lista que ya está en pantalla.
function score(p: SitePro, a: Answers): number {
  let s = 60;
  if (a.mod === "presencial") s += attendsInPerson(p) ? 18 : -40;
  else if (a.mod === "virtual") s += p.modality.includes("virtual") ? 10 : -40;
  else s += 10;
  if (a.ap) s += p.orientations.includes(a.ap) ? 20 : -25;
  else s += 10;
  if (a.re === "re") s += hasCoverage(p) ? 12 : -30;
  else s += 6;
  s += p.reviewCount ? Math.min(4, p.reviewCount / 5) : 0;
  return Math.max(40, Math.min(98, Math.round(s)));
}

function Matcher({ pros }: { pros: SitePro[] }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});

  const results =
    step === 3
      ? pros
          .map((p) => ({ p, s: score(p, answers) }))
          .sort((x, y) => y.s - x.s || y.p.reviewCount - x.p.reviewCount)
          .slice(0, 3)
      : [];

  return (
    <div className="matcher">
      <span className="eyebrow">Te ayudamos a elegir</span>
      <h3>Tres preguntas, tus mejores opciones</h3>
      <p className="sub">Menos de un minuto. No guardamos tus respuestas.</p>
      <div className="progress">
        <i style={{ width: `${Math.min(100, (step + 1) * 33.4)}%` }} />
      </div>
      {QUESTIONS.map((q, i) => (
        <div key={q.key} className={`q${step === i ? " on" : ""}`}>
          <h4>{q.title}</h4>
          <div className="opts">
            {q.options.map(([value, label, small]) => (
              <button
                key={label}
                type="button"
                className="opt"
                onClick={() => {
                  setAnswers((a) => ({ ...a, [q.key]: value }));
                  setStep(i + 1);
                }}
              >
                {label} {small && <small>{small}</small>}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className={`q${step === 3 ? " on" : ""}`}>
        <h4>Te pueden interesar</h4>
        <div className="results">
          {results.map(({ p, s }) => (
            <Link key={p.id} href={`/profesionales/${p.id}`} className="res">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo} alt="" />
              <div>
                <b>{p.name}</b>
                <small>
                  {p.orientations[0] ? orientationLabel(p.orientations[0]) : proTitle(p)} ·{" "}
                  {attendsInPerson(p) && placeOf(p) ? placeOf(p) : "Virtual"}
                  {hasCoverage(p) ? " · Obra social o reintegro" : ""}
                </small>
              </div>
              <span className="pct">{s}%</span>
            </Link>
          ))}
        </div>
        <button
          type="button"
          className="again"
          onClick={() => {
            setStep(0);
            setAnswers({});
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
