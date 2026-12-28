"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  addComment,
  deleteComment,
  deleteTopic,
  getFileUrls,
  removeFiles,
  saveResponse,
  updateTopic,
  uploadFile,
  type TeamAttachment,
  type TeamSpaceData,
  type TeamTopic,
} from "@/repositories/teamRepository";
import { notifyTeam } from "@/services/teamNotificationService";
import { DEFAULT_ANSWERS, STATUS, STATUS_ORDER } from "@/features/team/constants";
import type { TeamTopicStatus } from "@/types/database";
import {
  ACCEPTED_FILES,
  card,
  checkFiles,
  FileChips,
  fmtDate,
  input,
  label,
  main,
  mini,
  RichText,
  StatusChip,
} from "./ui";

function Attachments({ items, urls }: { items: TeamAttachment[]; urls: Record<string, string> }) {
  if (!items.length) return null;
  const images = items.filter((a) => a.mime_type?.startsWith("image/"));
  const others = items.filter((a) => !a.mime_type?.startsWith("image/"));
  return (
    <div className="mt-3 grid gap-2">
      {others.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {others.map((a) => (
            <a
              key={a.id}
              href={a.url ?? urls[a.file_path ?? ""]}
              target="_blank"
              rel="noopener noreferrer"
              className="flex max-w-full items-center gap-2 rounded-xl border-[1.5px] border-[#E6E1D8] px-3 py-1.5 text-[13.5px] font-semibold text-primary hover:border-primary"
            >
              <span className="rounded bg-[#4D8172] px-1.5 text-[10.5px] font-bold text-white">
                {a.url ? "LINK" : "PDF"}
              </span>
              <span className="truncate">{a.label}</span>
            </a>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((a) => {
            const src = urls[a.file_path ?? ""];
            return src ? (
              <a key={a.id} href={src} target="_blank" rel="noopener noreferrer" title="Ver en grande">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={a.label} className="h-36 max-w-full rounded-xl border border-[#E6E1D8] object-cover" />
              </a>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

function CommentForm({ topicId, onSaved }: { topicId: string; onSaved: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addFiles(list: File[]) {
    const { ok, problem } = checkFiles(list);
    setFiles((prev) => [...prev, ...ok]);
    setError(problem);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const id = await addComment(topicId, text.trim() || "Adjunto");
      const failed: string[] = [];
      for (const f of files) await uploadFile(topicId, f, id).catch(() => failed.push(f.name));
      notifyTeam({ type: "comment", commentId: id }).catch((err) => console.error(err));
      setText("");
      setFiles([]);
      if (failed.length) setError(`La anotación se guardó, pero no se pudo subir: ${failed.join(", ")}.`);
      await onSaved();
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Probá de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-2">
      <textarea
        aria-label="Nueva anotación"
        className={input}
        rows={3}
        maxLength={3000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const pasted = [...e.clipboardData.files];
          if (!pasted.length) return;
          e.preventDefault();
          addFiles(pasted);
        }}
        placeholder="Escribí una anotación…"
      />
      <FileChips files={files} onRemove={(i) => setFiles(files.filter((_, n) => n !== i))} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={main} disabled={saving || (!text.trim() && !files.length)}>
          {saving ? "Guardando…" : "Agregar anotación"}
        </button>
        <label>
          <span className={`${mini} inline-block cursor-pointer`}>Adjuntar captura o PDF</span>
          <input
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            className="sr-only"
            onChange={(e) => {
              addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </form>
  );
}

export function TopicDetail({
  topic,
  data,
  onChanged,
  onClose,
}: {
  topic: TeamTopic;
  data: TeamSpaceData;
  onChanged: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<{ title: string; body: string } | null>(null);

  const attachments = data.attachments.filter((a) => a.topic_id === topic.id);
  const comments = data.comments.filter((c) => c.topic_id === topic.id);
  const responses = data.responses.filter((r) => r.topic_id === topic.id);
  const nameOf = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? "Alguien del equipo";
  const mine = topic.created_by === data.me;
  const answers = topic.options.length ? topic.options : DEFAULT_ANSWERS;
  const myAnswer = responses.find((r) => r.user_id === data.me)?.answer;
  // Responden todas menos quien lo subió. Primero, la respuesta propia.
  const people = data.members
    .filter((m) => m.id !== topic.created_by)
    .sort((a, b) => Number(b.id === data.me) - Number(a.id === data.me));

  const paths = attachments.flatMap((a) => (a.file_path ? [a.file_path] : [])).join("|");
  useEffect(() => {
    if (!paths) return;
    let current = true;
    getFileUrls(paths.split("|"))
      .then((u) => current && setUrls(u))
      .catch((err) => {
        console.error(err);
        if (current) setError("No se pudieron cargar los archivos. Probá recargar la página.");
      });
    return () => {
      current = false;
    };
  }, [paths]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const answer = (value: string) =>
    run(async () => {
      if (value === myAnswer) return;
      await saveResponse(topic.id, value);
      notifyTeam({ type: "response", topicId: topic.id }).catch((err) => console.error(err));
      await onChanged();
    });

  const changeStatus = (status: TeamTopicStatus) =>
    run(async () => {
      await updateTopic(topic.id, { status });
      if (status === "publicado") {
        notifyTeam({ type: "published", topicId: topic.id }).catch((err) => console.error(err));
      }
      await onChanged();
    });

  const remove = () => {
    if (!confirm(`¿Borrar "${topic.title}" con sus respuestas y anotaciones? No se puede deshacer.`)) return;
    run(async () => {
      await deleteTopic(topic.id);
      await removeFiles(attachments);
      onClose();
      await onChanged();
    });
  };

  const removeComment = (id: string) => {
    if (!confirm("¿Borrar esta anotación?")) return;
    run(async () => {
      await deleteComment(id);
      await removeFiles(attachments.filter((a) => a.comment_id === id));
      await onChanged();
    });
  };

  return (
    <article className={card}>
      <button type="button" className={`${mini} mb-3 lg:hidden`} onClick={onClose}>
        ‹ Todos los temas
      </button>

      {draft ? (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await updateTopic(topic.id, { title: draft.title.trim(), body: draft.body.trim() });
              setDraft(null);
              await onChanged();
            });
          }}
        >
          <label className={label}>
            Título
            <input className={input} maxLength={140} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className={label}>
            Explicación
            <textarea className={input} rows={6} maxLength={6000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <button type="submit" className={main} disabled={busy || !draft.title.trim()}>
              Guardar cambios
            </button>
            <button type="button" className={mini} onClick={() => setDraft(null)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <>
          <h2 className="text-xl font-bold text-primary">{topic.title}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <span>
              {nameOf(topic.created_by)} · {fmtDate(topic.created_at)}
            </span>
            <StatusChip status={topic.status} />
            {topic.status !== "revisar" && <span>desde el {fmtDate(topic.status_changed_at)}</span>}
          </div>
          {topic.body && (
            <p className="mt-3 whitespace-pre-line break-words text-[15px]">
              <RichText text={topic.body} />
            </p>
          )}
        </>
      )}
      <Attachments items={attachments.filter((a) => !a.comment_id)} urls={urls} />

      <h3 className="mt-6 text-[15px] font-bold text-primary">Respuestas</h3>
      <div className="mt-2 grid gap-2">
        {people.map((p) => {
          const r = responses.find((x) => x.user_id === p.id);
          const isMe = p.id === data.me;
          return (
            <div key={p.id} className="rounded-2xl border-[1.5px] border-[#E6E1D8] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2 text-[14px]">
                <b className="text-primary">{isMe ? "Tu respuesta" : p.name}</b>
                {r ? (
                  <span className="text-muted-foreground">
                    {!isMe && <b className="text-[#2D6A4F]">{r.answer} </b>}· {fmtDate(r.updated_at)}
                  </span>
                ) : (
                  <span className="text-[#7a5518]">{isMe ? "· falta que respondas" : "· falta responder"}</span>
                )}
              </div>
              {isMe && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {answers.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={a === myAnswer}
                      disabled={busy}
                      onClick={() => answer(a)}
                      className={cn(mini, "px-4 py-2 text-[13.5px]", a === myAnswer && "border-[#4D8172] bg-[#4D8172] text-white")}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {people.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay nadie más en el equipo.</p>}
      </div>

      <h3 className="mt-6 text-[15px] font-bold text-primary">Anotaciones</h3>
      <ul className="mt-2 grid gap-3">
        {comments.map((c) => (
          <li key={c.id} className="rounded-2xl bg-[#F3EFE7] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
              <b className="text-[14px] text-primary">{nameOf(c.author_id)}</b>
              <span>· {fmtDate(c.created_at, true)}</span>
              {c.author_id === data.me && (
                <button type="button" className="ml-auto font-semibold hover:underline" disabled={busy} onClick={() => removeComment(c.id)}>
                  Borrar
                </button>
              )}
            </div>
            <p className="mt-1 whitespace-pre-line break-words text-[14.5px]">
              <RichText text={c.body} />
            </p>
            <Attachments items={attachments.filter((a) => a.comment_id === c.id)} urls={urls} />
          </li>
        ))}
        {comments.length === 0 && <li className="text-sm text-muted-foreground">Todavía no hay anotaciones.</li>}
      </ul>
      <CommentForm topicId={topic.id} onSaved={onChanged} />

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4">
        <label className="flex items-center gap-2 text-[13px] font-bold text-muted-foreground">
          Estado
          <select
            className={cn(input, "w-auto")}
            value={topic.status}
            disabled={busy}
            onChange={(e) => changeStatus(e.target.value as TeamTopicStatus)}
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS[s].label}
              </option>
            ))}
          </select>
        </label>
        {mine && !draft && (
          <span className="ml-auto flex gap-2">
            <button type="button" className={mini} disabled={busy} onClick={() => setDraft({ title: topic.title, body: topic.body })}>
              Editar
            </button>
            <button type="button" className={cn(mini, "text-[#9a3c33]")} disabled={busy} onClick={remove}>
              Borrar tema
            </button>
          </span>
        )}
      </div>
    </article>
  );
}
