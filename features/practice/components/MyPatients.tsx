"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buildWhatsappLink } from "@/lib/whatsapp";
import {
  NOTE_MAX,
  addPatientNote,
  deletePatientNote,
  getMyPatients,
  getPatientNotes,
  updatePatientNote,
  type MyPatient,
  type PatientNote,
} from "@/repositories/myPracticeRepository";
import { fmtDate, fmtDateTime, isoToday, normalize } from "@/features/practice/lib/dates";

const card =
  "rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]";
const input =
  "w-full rounded-xl border-[1.5px] border-[#E6E1D8] bg-[#FAF7F2] px-3 py-2 text-[14.5px] focus:border-[#4D8172] focus:outline-none";
const mini =
  "rounded-full border-[1.5px] border-[#E6E1D8] bg-white px-3 py-1.5 text-[12.5px] font-bold text-primary hover:border-primary disabled:opacity-50";

type Filter = "todos" | "proximo" | "retomar";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "proximo", label: "Con próximo turno" },
  { key: "retomar", label: "Sin turno hace más de un mes" },
];

const daysSince = (iso: string | null) =>
  iso ? Math.floor((Date.parse(isoToday()) - Date.parse(iso)) / 86_400_000) : Infinity;

function NoteItem({ note, onChanged }: { note: PatientNote; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.body);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
      setEditing(false);
      onChanged();
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-2xl bg-[#F3EFE7] p-3.5">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <span>{fmtDateTime(note.created_at)}</span>
        {note.updated_at.slice(0, 16) !== note.created_at.slice(0, 16) && <span>· editada</span>}
        {!editing && (
          <span className="ml-auto flex gap-1.5">
            <button type="button" className={mini} onClick={() => setEditing(true)}>
              Editar
            </button>
            <button
              type="button"
              className={mini}
              disabled={busy}
              onClick={() => {
                if (confirm("¿Borrar esta nota? No se puede recuperar.")) run(() => deletePatientNote(note.id));
              }}
            >
              Borrar
            </button>
          </span>
        )}
      </div>
      {editing ? (
        <div className="mt-2 grid gap-2">
          <textarea
            aria-label="Editar nota"
            className={cn(input, "min-h-24")}
            value={text}
            maxLength={NOTE_MAX}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50"
              disabled={busy || !text.trim()}
              onClick={() => run(() => updatePatientNote(note.id, text))}
            >
              Guardar
            </button>
            <button
              type="button"
              className={mini}
              onClick={() => {
                setText(note.body);
                setEditing(false);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 whitespace-pre-line text-[14.5px]">{note.body}</p>
      )}
    </li>
  );
}

function PatientDetail({
  patient,
  professionalId,
  onNotesChanged,
}: {
  patient: MyPatient;
  professionalId: string;
  onNotesChanged: () => void;
}) {
  const [notes, setNotes] = useState<PatientNote[] | null>(null);
  const [notesFailed, setNotesFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    getPatientNotes(professionalId, patient.patient_key)
      .then((n) => {
        setNotesFailed(false);
        setNotes(n);
      })
      .catch((e) => {
        console.error(e);
        setNotesFailed(true);
        setNotes([]);
      });

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.patient_key]);

  async function add() {
    setBusy(true);
    try {
      await addPatientNote(professionalId, patient.patient_key, draft);
      setDraft("");
      await load();
      onNotesChanged();
    } catch (e) {
      console.error(e);
      alert(e instanceof Error && e.message.includes("máximo") ? e.message : "No se pudo guardar. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 grid gap-4 border-t border-[#EFEAE1] pt-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="grid content-start gap-2 text-[14px]">
        <p>
          <span className="text-muted-foreground">WhatsApp: </span>
          {patient.whatsapp ? `+${patient.whatsapp_country} ${patient.whatsapp}`.replace("+AR ", "") : "—"}
        </p>
        {patient.email && (
          <p className="break-all">
            <span className="text-muted-foreground">Mail: </span>
            {patient.email}
          </p>
        )}
        <p>
          <span className="text-muted-foreground">Primera sesión: </span>
          {patient.first_date ? fmtDate(patient.first_date) : "—"}
        </p>
        <p>
          <span className="text-muted-foreground">Ausencias: </span>
          {patient.no_shows} · <span className="text-muted-foreground">Cancelados: </span>
          {patient.cancelled}
        </p>
        <Link href="/profesional/turnos" className="mt-1 text-[13px] font-bold text-[#4D8172] hover:underline">
          Ver la agenda →
        </Link>
      </div>
      <div>
        <h3 className="text-[15px] font-bold text-primary">Notas</h3>
        <p className="text-[12.5px] text-muted-foreground">
          Recordatorios para vos. No es una historia clínica.
        </p>
        <div className="mt-2 grid gap-2">
          <label className="sr-only" htmlFor={`note-${patient.patient_key}`}>
            Nueva nota
          </label>
          <textarea
            id={`note-${patient.patient_key}`}
            className={cn(input, "min-h-20")}
            placeholder="Por ejemplo: prefiere turnos a la tarde; retomar el tema del trabajo."
            value={draft}
            maxLength={NOTE_MAX}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50"
              disabled={busy || !draft.trim()}
              onClick={add}
            >
              Guardar nota
            </button>
            <span className="text-[12px] text-muted-foreground">
              {draft.length}/{NOTE_MAX}
            </span>
          </div>
        </div>
        {notesFailed ? (
          <p className="mt-3 text-sm text-[#B4534A]">No pudimos cargar tus notas. Recargá la página.</p>
        ) : notes == null ? (
          <p className="mt-3 text-sm text-muted-foreground">Cargando notas…</p>
        ) : notes.length > 0 ? (
          <ul className="mt-3 grid gap-2">
            {notes.map((n) => (
              <NoteItem
                key={n.id}
                note={n}
                onChanged={() => {
                  load();
                  onNotesChanged();
                }}
              />
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

// "Mis pacientes": todas las personas que tuvieron turno con la profesional, con sus sesiones y
// notas privadas. Los datos salen de la agenda; las notas solo las ve ella.
export function MyPatients({ professionalId }: { professionalId: string }) {
  const [patients, setPatients] = useState<MyPatient[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [open, setOpen] = useState<string | null>(null);

  const load = () =>
    getMyPatients()
      .then(setPatients)
      .catch((e) => {
        console.error(e);
        setFailed(e?.message?.includes("no está activada") ? "off" : "error");
      });

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    if (!patients) return [];
    const q = normalize(query);
    return patients
      .filter((p) => !q || normalize(`${p.first_name} ${p.last_name}`).includes(q))
      .filter((p) =>
        filter === "proximo" ? !!p.next_date : filter === "retomar" ? p.sessions > 0 && !p.next_date && daysSince(p.last_date) > 30 : true,
      );
  }, [patients, query, filter]);

  if (failed === "off") {
    return (
      <div className={card}>
        <h1 className="text-2xl font-semibold text-brand-navy">Mis pacientes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Esta sección no está disponible por ahora.</p>
      </div>
    );
  }

  const all = (patients ?? []).filter((p) => p.sessions > 0 || p.next_date);
  const today = isoToday();
  const monthStart = today.slice(0, 8) + "01";
  const withNext = all.filter((p) => p.next_date).length;
  // Primera sesión (hecha o del día) dentro de este mes, sin contar las que todavía no llegaron.
  const newThisMonth = all.filter((p) => p.first_date && p.first_date >= monthStart && p.first_date <= today).length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold text-brand-navy">Mis pacientes</h1>
        <p className="text-sm text-muted-foreground">
          Todas las personas que reservaron con vos, armado con tu agenda. Tus notas son privadas: solo
          las ves vos y no aparecen en el panel del equipo SALUS.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { t: "Pacientes", v: all.length, n: "con al menos una sesión o un turno" },
          { t: "Con próximo turno", v: withNext, n: "ya reservaron" },
          { t: "Nuevos este mes", v: newThisMonth, n: "primera sesión este mes" },
        ].map((k) => (
          <div key={k.t} className={card}>
            <small className="block text-[13px] text-muted-foreground">{k.t}</small>
            <b className="mt-1 block text-[30px] font-bold leading-tight text-primary">
              {patients ? k.v : "—"}
            </b>
            <span className="text-[13px] text-muted-foreground">{k.n}</span>
          </div>
        ))}
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="patient-search">
            Buscar paciente
          </label>
          <input
            id="patient-search"
            className={cn(input, "max-w-xs")}
            placeholder="Buscar por nombre"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar pacientes">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[13px] font-bold",
                  filter === f.key ? "bg-primary text-white" : "bg-[#F3EFE7] text-primary hover:bg-[#EEF4F1]",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {failed === "error" ? (
          <p className="mt-4 text-sm text-[#B4534A]">No pudimos cargar tus pacientes. Recargá la página.</p>
        ) : !patients ? (
          <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {(patients ?? []).length === 0
              ? "Todavía no tenés pacientes. Cuando alguien reserve con vos, aparece acá."
              : "No hay pacientes con ese filtro."}
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5">
            {shown.map((p) => {
              const isOpen = open === p.patient_key;
              const name = `${p.first_name} ${p.last_name}`.trim();
              return (
                <li key={p.patient_key} className="rounded-2xl border-[1.5px] border-[#EFEAE1] p-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : p.patient_key)}
                      aria-expanded={isOpen}
                      // En celular el nombre ocupa su propio renglón y los botones van abajo.
                      className="flex min-w-0 basis-full items-center gap-3 text-left sm:basis-0 sm:flex-1"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#EEF4F1] text-[14px] font-bold text-[#2f5f52]">
                        {(p.first_name[0] ?? "") + (p.last_name[0] ?? "")}
                      </span>
                      <span className="min-w-0">
                        <b className="block truncate text-[15.5px] text-primary">{name}</b>
                        <span className="text-[13px] text-muted-foreground">
                          {p.sessions > 0
                            ? `${p.sessions} ${p.sessions === 1 ? "sesión" : "sesiones"}`
                            : p.next_date
                              ? "Paciente nuevo"
                              : p.no_shows > 0
                                ? `No asistió${p.no_shows > 1 ? ` (${p.no_shows} veces)` : ""}`
                                : "Canceló su turno"}
                          {p.last_date && ` · última ${fmtDate(p.last_date)}`}
                          {p.last_modality && ` · ${p.last_modality}`}
                          {p.note_count > 0 && ` · ${p.note_count} ${p.note_count === 1 ? "nota" : "notas"}`}
                        </span>
                      </span>
                    </button>
                    {p.next_date ? (
                      <span className="rounded-full bg-[#EEF4F1] px-3 py-1 text-[12.5px] font-bold text-[#2f5f52]">
                        Próximo: {fmtDate(p.next_date)} {p.next_time?.slice(0, 5)}
                      </span>
                    ) : p.last_date && daysSince(p.last_date) > 30 ? (
                      <span className="rounded-full bg-[#F4E8D3] px-3 py-1 text-[12.5px] font-bold text-[#7a5518]">
                        Sin turno hace {daysSince(p.last_date)} días
                      </span>
                    ) : null}
                    {p.whatsapp && (
                      <a
                        className={mini}
                        target="_blank"
                        rel="noopener noreferrer"
                        href={buildWhatsappLink(p.whatsapp, p.whatsapp_country, `Hola ${p.first_name}, `)}
                      >
                        WhatsApp
                      </a>
                    )}
                    <button type="button" className={mini} onClick={() => setOpen(isOpen ? null : p.patient_key)}>
                      {isOpen ? "Cerrar" : "Ver y anotar"}
                    </button>
                  </div>
                  {isOpen && (
                    <PatientDetail patient={p} professionalId={professionalId} onNotesChanged={load} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
