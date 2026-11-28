"use client";

import { Icon, type IconName } from "@/components/site/icons";
import type { SitePro } from "@/features/site/types";

// Mismo orden e íconos que la maqueta.
const MOTIVES: [string, IconName][] = [
  ["Adultos general", "i-user"],
  ["Adolescentes", "i-spark"],
  ["Psicología infantil", "i-heart"],
  ["Persona mayor", "i-leaf"],
  ["Pareja", "i-users"],
  ["Orientación vocacional", "i-chart"],
  ["Trastornos de la conducta alimentaria", "i-heart"],
  ["Consumo problemático", "i-link"],
  ["Sexualidad y género", "i-heart"],
  ["Transición de género", "i-spark"],
  ["Violencia de género", "i-shield"],
  ["Neurodivergencias", "i-spark"],
  ["Perinatal (maternidad)", "i-heart"],
  ["Psicología deportiva", "i-chart"],
  ["Psicooncología", "i-leaf"],
  ["Neuropsicología", "i-link"],
];
const TONES = ["ic-sage", "ic-gold", "ic-navy", "ic-olive"];

export function Motives({ pros, onPick }: { pros: SitePro[]; onPick: (reason: string) => void }) {
  return (
    <section className="sec motives">
      <div className="wrap">
        <div className="sec-head">
          <span className="eyebrow">Motivos de consulta</span>
          <h2>¿Qué te trae a terapia?</h2>
          <p className="lead">
            Elegí lo que más se parece a lo que estás atravesando. No hace falta tenerlo claro:
            también podés empezar por “Adultos general”.
          </p>
        </div>
        <div className="mot-grid">
          {MOTIVES.map(([reason, icon], i) => {
            const n = pros.filter((p) => p.reasons.includes(reason)).length;
            return (
              <button key={reason} className="mot" type="button" onClick={() => onPick(reason)}>
                <span className={`d ${TONES[i % 4]}`}>
                  <Icon name={icon} />
                </span>
                <span>
                  {reason}
                  <small style={{ display: "block", fontWeight: 500, fontSize: 12.5, opacity: 0.65 }}>
                    {n} {n === 1 ? "profesional" : "profesionales"}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
