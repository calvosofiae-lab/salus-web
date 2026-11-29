"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  deletePortalPost,
  getAllFeedback,
  getPortalPosts,
  savePortalPost,
  updateFeedback,
  type FeedbackWithProfessional,
  type PortalPost,
} from "@/repositories/portalRepository";
import type { FeedbackStatus, PortalPostKind } from "@/types/database";

const card =
  "rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]";
const input =
  "w-full rounded-xl border-[1.5px] border-[#E6E1D8] bg-[#FAF7F2] px-3 py-2 text-[14.5px] focus:border-[#4D8172] focus:outline-none";
const mini =
  "rounded-full border-[1.5px] border-[#E6E1D8] bg-white px-3 py-1.5 text-[12.5px] font-bold text-primary hover:border-primary disabled:opacity-50";

const KIND_LABEL: Record<PortalPostKind, string> = {
  aviso: "Aviso",
  novedad: "Novedad",
  proximo: "Próximo desarrollo",
};
const FEEDBACK_KIND = { mejora: "Idea o mejora", problema: "Algo no funciona", comentario: "Comentario" } as const;
const STATUS_LABEL: Record<FeedbackStatus, string> = { nuevo: "Nuevo", visto: "Leído", hecho: "Resuelto" };
const STATUS_CLASS: Record<FeedbackStatus, string> = {
  nuevo: "bg-[#E9EEF4] text-[#1B2F48]",
  visto: "bg-[#F4E8D3] text-[#7a5518]",
  hecho: "bg-[#EEF4F1] text-[#2f5f52]",
};

type Draft = { id?: string; kind: PortalPostKind; title: string; body: string; pinned: boolean; date: string };

// Fecha y hora local para <input type="datetime-local">.
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
// La fecha se completa en el navegador (al prerenderizar no hay "ahora" estable).
const emptyDraft = (): Draft => ({ kind: "novedad", title: "", body: "", pinned: false, date: "" });
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });

function FeedbackRow({ f, onSaved }: { f: FeedbackWithProfessional; onSaved: () => void }) {
  const [reply, setReply] = useState(f.admin_reply ?? "");
  const [busy, setBusy] = useState(false);

  async function save(changes: { status?: FeedbackStatus; admin_reply?: string | null }) {
    setBusy(true);
    try {
      await updateFeedback(f.id, changes);
      onSaved();
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("rounded-2xl p-4", f.status === "nuevo" ? "bg-[#FFFBF3] ring-1 ring-[#EBD3A3]" : "bg-[#F3EFE7]")}>
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
        <b className="text-[14px] text-primary">{f.professionals?.full_name ?? "Profesional"}</b>
        <span>· {FEEDBACK_KIND[f.kind]}</span>
        <span>· {fmtDate(f.created_at)}</span>
        <span className={cn("ml-auto rounded-full px-2 py-0.5 font-bold", STATUS_CLASS[f.status])}>
          {STATUS_LABEL[f.status]}
        </span>
      </div>
      <p className="mt-1.5 whitespace-pre-line text-[14.5px]">{f.message}</p>
      <div className="mt-2.5 grid gap-2">
        <label className="sr-only" htmlFor={`reply-${f.id}`}>
          Respuesta
        </label>
        <textarea
          id={`reply-${f.id}`}
          rows={2}
          maxLength={1000}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Respuesta (la ve la profesional en su portal)"
          className={input}
        />
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={mini}
            disabled={busy || reply === (f.admin_reply ?? "")}
            onClick={() => save({ admin_reply: reply.trim() || null, status: f.status === "nuevo" ? "visto" : f.status })}
          >
            Guardar respuesta
          </button>
          {(["nuevo", "visto", "hecho"] as FeedbackStatus[])
            .filter((s) => s !== f.status)
            .map((s) => (
              <button key={s} type="button" className={mini} disabled={busy} onClick={() => save({ status: s })}>
                Marcar {STATUS_LABEL[s].toLowerCase()}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

export function AdminPortal() {
  const [posts, setPosts] = useState<PortalPost[] | null>(null);
  const [feedback, setFeedback] = useState<FeedbackWithProfessional[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"" | FeedbackStatus>("");
  const [now, setNow] = useState<number | null>(null);

  async function load() {
    try {
      const [p, f] = await Promise.all([getPortalPosts(), getAllFeedback()]);
      setPosts(p);
      setFeedback(f);
    } catch (e) {
      console.error("Portal admin:", e);
      setError("No pudimos cargar el portal. Probá recargar la página.");
    }
  }

  useEffect(() => {
    load();
    setNow(Date.now());
  }, []);

  // Fecha de publicación por defecto: ahora (se completa en el navegador).
  useEffect(() => {
    if (!draft.date) setDraft((d) => ({ ...d, date: toLocalInput(new Date().toISOString()) }));
  }, [draft.date]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.body.trim()) return;
    setSaving(true);
    try {
      await savePortalPost({
        id: draft.id,
        kind: draft.kind,
        title: draft.title.trim(),
        body: draft.body.trim(),
        pinned: draft.pinned,
        published_at: draft.date ? new Date(draft.date).toISOString() : new Date().toISOString(),
      });
      setDraft(emptyDraft());
      await load();
    } catch (err) {
      console.error(err);
      alert("No se pudo guardar la publicación. Revisá que el título y el texto no estén vacíos.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: PortalPost) {
    if (!confirm(`¿Borrar "${p.title}"? Las profesionales dejan de verla.`)) return;
    try {
      await deletePortalPost(p.id);
      if (draft.id === p.id) setDraft(emptyDraft());
      await load();
    } catch (e) {
      console.error(e);
      alert("No se pudo borrar.");
    }
  }

  const pending = feedback.filter((f) => f.status === "nuevo").length;
  const shownFeedback = feedback.filter((f) => !filter || f.status === filter);

  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold text-primary">Novedades</h1>
        <p className="text-[15px] text-muted-foreground">
          Lo que publiquen acá lo ven todas las profesionales en su portal (salusprofesionales.com.ar/novedades).
          Abajo están los comentarios que les mandan.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <section className={card}>
          <h2 className="text-[17px] font-bold text-primary">{draft.id ? "Editar publicación" : "Nueva publicación"}</h2>
          <form onSubmit={submit} className="mt-3 grid gap-3">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de publicación">
              {(Object.keys(KIND_LABEL) as PortalPostKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={draft.kind === k}
                  onClick={() => setDraft({ ...draft, kind: k })}
                  className={cn(mini, draft.kind === k && "border-primary bg-primary text-white")}
                >
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
            <label className="grid gap-1 text-[13px] font-bold text-muted-foreground">
              Título
              <input
                className={input}
                maxLength={140}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Por ejemplo: Ya podés marcar tus vacaciones"
              />
            </label>
            <label className="grid gap-1 text-[13px] font-bold text-muted-foreground">
              Texto
              <textarea
                className={input}
                rows={6}
                maxLength={4000}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap items-end gap-4">
              <label className="grid gap-1 text-[13px] font-bold text-muted-foreground">
                Se publica el
                <input
                  type="datetime-local"
                  className={input}
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2 pb-2 text-[14px] font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={draft.pinned}
                  onChange={(e) => setDraft({ ...draft, pinned: e.target.checked })}
                  className="size-4 accent-[#4D8172]"
                />
                Destacar arriba (importante)
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving || !draft.title.trim() || !draft.body.trim()}
                className="rounded-full bg-primary px-5 py-2 text-[14px] font-bold text-white disabled:opacity-50"
              >
                {saving ? "Guardando…" : draft.id ? "Guardar cambios" : "Publicar"}
              </button>
              {draft.id && (
                <button type="button" className={mini} onClick={() => setDraft(emptyDraft())}>
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </section>

        <section className={card}>
          <h2 className="text-[17px] font-bold text-primary">Publicaciones</h2>
          <div className="mt-3 grid max-h-[560px] gap-2 overflow-y-auto pr-1">
            {posts === null ? (
              <p className="text-sm text-muted-foreground">Cargando…</p>
            ) : posts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no hay publicaciones.</p>
            ) : (
              posts.map((p) => (
                <div key={p.id} className="rounded-2xl bg-[#F3EFE7] p-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                    <span className="font-bold text-primary">{KIND_LABEL[p.kind]}</span>
                    {p.pinned && <span className="rounded-full bg-[#E2B05C] px-2 py-0.5 text-[10.5px] font-extrabold uppercase text-[#1B2F48]">Importante</span>}
                    <span>· {fmtDate(p.published_at)}</span>
                    {now !== null && new Date(p.published_at).getTime() > now && (
                      <span className="rounded-full bg-[#E9EEF4] px-2 py-0.5 font-bold text-[#1B2F48]">Programada</span>
                    )}
                  </div>
                  <b className="mt-1 block text-[14.5px] text-primary">{p.title}</b>
                  <p className="line-clamp-2 text-[13.5px] text-muted-foreground">{p.body}</p>
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      className={mini}
                      onClick={() =>
                        setDraft({ id: p.id, kind: p.kind, title: p.title, body: p.body, pinned: p.pinned, date: toLocalInput(p.published_at) })
                      }
                    >
                      Editar
                    </button>
                    <button type="button" className={cn(mini, "text-[#9a3c33]")} onClick={() => remove(p)}>
                      Borrar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-primary">Comentarios de las profesionales</h2>
            <p className="text-[13.5px] text-muted-foreground">
              {pending ? `${pending} sin leer.` : "Todos leídos."} La respuesta la ven en su portal.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([["", "Todos"], ["nuevo", "Nuevos"], ["visto", "Leídos"], ["hecho", "Resueltos"]] as const).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setFilter(k)} className={cn(mini, filter === k && "border-[#4D8172] bg-[#4D8172] text-white")}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 grid gap-2.5">
          {shownFeedback.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay comentarios {filter ? "con ese estado" : "todavía"}.</p>
          ) : (
            shownFeedback.map((f) => <FeedbackRow key={`${f.id}-${f.updated_at}`} f={f} onSaved={load} />)
          )}
        </div>
      </section>
    </div>
  );
}
