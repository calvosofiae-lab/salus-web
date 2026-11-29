"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { getSearchSettings } from "@/repositories/adminStatsRepository";
import { setProFeatures } from "@/repositories/myPracticeRepository";

const card =
  "rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]";

type Key = "pro_patients_enabled" | "pro_income_enabled";

const ITEMS: { key: Key; title: string; body: string }[] = [
  {
    key: "pro_patients_enabled",
    title: "Mis pacientes",
    body: "Cada profesional ve la lista de personas que reservaron con ella, sus sesiones y su próximo turno, y puede dejarse notas privadas. Ustedes no ven esas notas.",
  },
  {
    key: "pro_income_enabled",
    title: "Mis ingresos",
    body: "Cada profesional ve cuánto le viene generando su agenda en SALUS mes a mes (estimado con su valor de consulta), lo ya reservado para los próximos meses y las visitas a su perfil.",
  },
];

// Interruptores de las secciones nuevas del panel profesional. Prender o apagar es inmediato:
// la pestaña aparece o desaparece la próxima vez que la profesional abre su panel, y apagada la
// base no devuelve esos datos. Apagar no borra las notas que ya escribieron.
export function ProFeaturesSettings() {
  const [state, setState] = useState<Record<Key, boolean> | null>(null);
  const [busy, setBusy] = useState<Key | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    getSearchSettings()
      .then((s) =>
        setState({
          pro_patients_enabled: !!s?.pro_patients_enabled,
          pro_income_enabled: !!s?.pro_income_enabled,
        }),
      )
      .catch((e) => {
        console.error(e);
        setLoadFailed(true);
      });
  }, []);

  async function toggle(key: Key) {
    if (!state) return;
    const next = !state[key];
    setBusy(key);
    try {
      await setProFeatures({ [key]: next });
      setState({ ...state, [key]: next });
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar. Probá de nuevo.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={card} aria-labelledby="pro-features-title">
      <h2 id="pro-features-title" className="text-[17px] font-bold text-primary">
        Secciones del panel profesional
      </h2>
      <p className="mt-0.5 text-[13.5px] text-muted-foreground">
        Propuesta: herramientas para que cada profesional vea cómo le va en SALUS. Están apagadas hasta que
        ustedes las prendan, y se pueden apagar cuando quieran.
      </p>
      {loadFailed && (
        <p className="mt-2 text-sm text-[#B4534A]">No pudimos cargar cómo están. Recargá la página.</p>
      )}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {ITEMS.map((it) => {
          const on = !!state?.[it.key];
          return (
            <div key={it.key} className="flex items-start gap-3 rounded-2xl bg-[#F3EFE7] p-4">
              <div className="min-w-0 flex-1">
                <b className="text-[15px] text-primary">{it.title}</b>
                <p className="mt-0.5 text-[13.5px] text-muted-foreground">{it.body}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${it.title}: ${on ? "prendida" : "apagada"}`}
                disabled={!state || busy === it.key}
                onClick={() => toggle(it.key)}
                className={cn(
                  "relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50",
                  on ? "bg-[#4D8172]" : "bg-[#CFC8BC]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 size-5 rounded-full bg-white shadow transition-all",
                    on ? "left-6" : "left-1",
                  )}
                />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
