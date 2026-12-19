"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  getOwnFeedback,
  getPortalPosts,
  sendFeedback,
  type Feedback,
  type PortalPost,
} from "@/repositories/portalRepository";
import { markNewsSeen } from "@/features/portal/lib/newsSeen";
import type { FeedbackKind } from "@/types/database";

const card =
  "rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]";

export interface ProfileCheck {
  label: string;
  ok: boolean;
  href: string;
  hint: string;
}

// Paso a paso: cómo funciona la web para una profesional, con links a cada pantalla.
const GUIDE: { title: string; href?: string; cta?: string; body: React.ReactNode }[] = [
  {
    title: "Completá tu perfil",
    href: "/profesional/perfil",
    cta: "Ir a Mi perfil",
    body: (
      <>
        Es lo primero que ve un paciente: tu foto, tu presentación en tus palabras, los motivos de
        consulta con los que trabajás, tu orientación, el valor de la sesión y tu WhatsApp. Los
        perfiles completos aparecen más arriba y reciben más reservas.
      </>
    ),
  },
  {
    title: "Cargá tu horario semanal",
    href: "/profesional/turnos",
    cta: "Ir a Agenda",
    body: (
      <>
        En <b>Agenda → Horario semanal</b> cargás tus franjas de lunes a sábado (podés poner más de una
        por día) y, en cada una, si atendés <b>virtual, presencial o las dos</b>. Ahí también elegís si
        tus sesiones duran 45 o 60 minutos. Con eso la web arma sola tus turnos libres.
      </>
    ),
  },
  {
    title: "Bloqueá días y vacaciones",
    href: "/profesional/turnos",
    cta: "Ir a Agenda",
    body: (
      <>
        Si un día no atendés, elegilo en el calendario y tocá <b>Bloquear día</b> (o bloqueá un
        horario puntual). Para vacaciones, en <b>Agenda → Vacaciones y días libres</b> cargás un
        período entero (desde / hasta): esos días no se pueden reservar y te avisamos si ya tenías
        turnos en esas fechas.
      </>
    ),
  },
  {
    title: "Así te reservan los pacientes",
    body: (
      <>
        En la web eligen virtual o presencial, el día y el horario, y dejan sus datos. Te llega un
        mail con la reserva y el turno aparece en tu agenda con el WhatsApp del paciente. El día
        anterior al paciente le llega un recordatorio.
      </>
    ),
  },
  {
    title: "Cargá turnos vos",
    href: "/profesional/turnos",
    cta: "Ir a Agenda",
    body: (
      <>
        Si un paciente te escribe directo, cargalo con <b>Nuevo turno</b> en la agenda. Podés
        repetirlo cada semana, cada 15 días o cada mes, y así ese horario no se ofrece en la web.
      </>
    ),
  },
  {
    title: "Después de cada sesión",
    body: (
      <>
        Marcá el turno como <b>Realizado</b>, <b>No asistió</b> o <b>Cancelado</b>. Cuando lo marcás
        realizado, al paciente le llega una encuesta para valorar la sesión; los comentarios se
        publican en tu perfil después de que el equipo de SALUS los revisa. Si hay que mover un turno,
        usá <b>Reprogramar</b> y avisale por WhatsApp con el mensaje armado.
      </>
    ),
  },
  {
    title: "Mirá tus reportes",
    href: "/profesional/reportes",
    cta: "Ir a Reportes",
    body: (
      <>
        En <b>Reportes</b> leés los comentarios de tus pacientes que ya se publicaron en tu perfil.
      </>
    ),
  },
];

const KIND_LABEL: Record<FeedbackKind, string> = {
  mejora: "Idea o mejora",
  problema: "Algo no funciona",
  comentario: "Comentario",
};
const STATUS_LABEL = { nuevo: "Enviado", visto: "Leído por SALUS", hecho: "Resuelto" } as const;
const STATUS_CLASS = {
  nuevo: "bg-[#E9EEF4] text-[#1B2F48]",
  visto: "bg-[#F4E8D3] text-[#7a5518]",
  hecho: "bg-[#EEF4F1] text-[#2f5f52]",
} as const;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });

function PostCard({ post, accent = false }: { post: PortalPost; accent?: boolean }) {
  return (
    <article
      className={cn(
        "rounded-2xl p-4",
        accent ? "border border-[#EBD3A3] bg-[#FFFBF3]" : "bg-[#F3EFE7]",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        {post.pinned && (
          <span className="rounded-full bg-[#E2B05C] px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1B2F48]">
            Importante
          </span>
        )}
        <span>{fmtDate(post.published_at)}</span>
      </div>
      <h3 className="mt-1 text-[15.5px] font-bold text-primary">{post.title}</h3>
      <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-foreground">{post.body}</p>
    </article>
  );
}

export function ProfessionalPortal({
  professionalId,
  firstName,
  checks,
}: {
  professionalId: string;
  firstName: string;
  checks: ProfileCheck[];
}) {
  const [posts, setPosts] = useState<PortalPost[] | null>(null);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<FeedbackKind>("mejora");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState<"idle" | "sending" | "sent">("idle");
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getPortalPosts(), getOwnFeedback(professionalId)])
      .then(([p, f]) => {
        setPosts(p);
        setFeedback(f);
        markNewsSeen();
      })
      .catch((e) => {
        console.error("Portal:", e);
        setError("No pudimos cargar las novedades. Probá recargar la página.");
      });
  }, [professionalId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || sending === "sending") return;
    setSending("sending");
    setSendError(null);
    try {
      await sendFeedback(professionalId, kind, message);
      setMessage("");
      setSending("sent");
      setFeedback(await getOwnFeedback(professionalId));
    } catch (err) {
      setSending("idle");
      const text = err instanceof Error ? err.message : "";
      setSendError(
        text.includes("varios comentarios")
          ? text
          : "No pudimos enviar tu comentario. Probá de nuevo en un rato.",
      );
    }
  }

  const avisos = posts?.filter((p) => p.kind === "aviso") ?? [];
  const novedades = posts?.filter((p) => p.kind === "novedad") ?? [];
  const proximos = posts?.filter((p) => p.kind === "proximo") ?? [];
  const done = checks.filter((c) => c.ok).length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#4D8172]">Novedades</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Hola, {firstName}</h1>
        <p className="mt-1 max-w-2xl text-[15px] text-muted-foreground">
          Acá te contamos cómo funciona la web, qué fuimos sumando y qué viene. Y podés dejarnos tus
          ideas: las leemos todas.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {avisos.length > 0 && (
        <section className={card} aria-labelledby="avisos">
          <h2 id="avisos" className="text-[17px] font-bold text-primary">
            Avisos
          </h2>
          <div className="mt-3 grid gap-3">
            {avisos.map((p) => (
              <PostCard key={p.id} post={p} accent />
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col gap-5">
          <section className={card} aria-labelledby="guia">
            <h2 id="guia" className="text-[17px] font-bold text-primary">
              Paso a paso: cómo funciona
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">
              Para la primera vez, o para repasar cuando quieras.
            </p>
            <ol className="mt-3 grid gap-2">
              {GUIDE.map((step, i) => (
                <li key={step.title}>
                  <details className="group rounded-2xl bg-[#F3EFE7] p-3.5 open:bg-[#EEF4F1]" open={i === 0}>
                    <summary className="flex cursor-pointer list-none items-center gap-3 font-bold text-primary">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-[13px] text-white">
                        {i + 1}
                      </span>
                      {step.title}
                      <span className="ml-auto text-lg text-muted-foreground group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 pl-10 text-[14px] leading-relaxed text-foreground">{step.body}</p>
                    {step.href && (
                      <Link
                        href={step.href}
                        className="ml-10 mt-2 inline-block text-[13.5px] font-bold text-[#4D8172] underline underline-offset-2"
                      >
                        {step.cta} →
                      </Link>
                    )}
                  </details>
                </li>
              ))}
            </ol>
          </section>

          <section className={card} aria-labelledby="novedades">
            <h2 id="novedades" className="text-[17px] font-bold text-primary">
              Novedades
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">Lo último que sumamos a la web.</p>
            <div className="mt-3 grid gap-3">
              {posts === null ? (
                <p className="text-sm text-muted-foreground">Cargando…</p>
              ) : novedades.length ? (
                novedades.map((p) => <PostCard key={p.id} post={p} />)
              ) : (
                <p className="text-sm text-muted-foreground">Todavía no hay novedades.</p>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className={card} aria-labelledby="perfil">
            <h2 id="perfil" className="text-[17px] font-bold text-primary">
              Tu perfil hoy
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">
              {done === checks.length
                ? "¡Está completo! Así te encuentran más fácil."
                : `Completaste ${done} de ${checks.length}. Lo que falta te ayuda a recibir más reservas.`}
            </p>
            <div className="mt-3 h-2 rounded-full bg-[#F3EFE7]">
              <div
                className="h-full rounded-full bg-[#4D8172]"
                style={{ width: `${(done / Math.max(1, checks.length)) * 100}%` }}
              />
            </div>
            <ul className="mt-3 grid gap-1.5">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-2.5 text-[14px]">
                  <span
                    className={cn(
                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white",
                      c.ok ? "bg-[#4D8172]" : "bg-[#C9C2B6]",
                    )}
                    aria-hidden="true"
                  >
                    {c.ok ? "✓" : ""}
                  </span>
                  <span>
                    <span className={c.ok ? "text-muted-foreground" : "font-semibold text-primary"}>{c.label}</span>
                    {!c.ok && (
                      <>
                        {" · "}
                        <Link href={c.href} className="text-[#4D8172] underline underline-offset-2">
                          {c.hint}
                        </Link>
                      </>
                    )}
                    <span className="sr-only">{c.ok ? " (listo)" : " (falta)"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className={card} aria-labelledby="proximos">
            <h2 id="proximos" className="text-[17px] font-bold text-primary">
              Próximos desarrollos
            </h2>
            <div className="mt-3 grid gap-3">
              {proximos.length ? (
                proximos.map((p) => <PostCard key={p.id} post={p} />)
              ) : (
                <p className="text-sm text-muted-foreground">Pronto te contamos lo que viene.</p>
              )}
            </div>
          </section>

          <section className={card} aria-labelledby="comentarios">
            <h2 id="comentarios" className="text-[17px] font-bold text-primary">
              Dejanos tu comentario
            </h2>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">
              Ideas, algo que no funciona o lo que quieras contarnos. Solo lo ve el equipo de SALUS.
            </p>
            <form onSubmit={submit} className="mt-3 grid gap-2.5">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de comentario">
                {(Object.keys(KIND_LABEL) as FeedbackKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => setKind(k)}
                    className={cn(
                      "rounded-full border-[1.5px] px-3 py-1.5 text-[13px] font-bold",
                      kind === k
                        ? "border-primary bg-primary text-white"
                        : "border-[#E6E1D8] bg-white text-primary",
                    )}
                  >
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
              <label className="sr-only" htmlFor="feedback-message">
                Tu comentario
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (sending === "sent") setSending("idle");
                }}
                placeholder="Por ejemplo: me gustaría poder…"
                className="w-full rounded-2xl border-[1.5px] border-[#E6E1D8] bg-[#FAF7F2] p-3 text-[14.5px] focus:border-[#4D8172] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={!message.trim() || sending === "sending"}
                  className="rounded-full bg-primary px-5 py-2 text-[14px] font-bold text-white disabled:opacity-50"
                >
                  {sending === "sending" ? "Enviando…" : "Enviar"}
                </button>
                {sending === "sent" && (
                  <span className="text-[13px] text-[#2f7d5b]" role="status">
                    ¡Gracias! Lo recibimos.
                  </span>
                )}
                {sendError && (
                  <span className="text-[13px] text-red-600" role="alert">
                    {sendError}
                  </span>
                )}
              </div>
            </form>

            {feedback.length > 0 && (
              <div className="mt-4 grid gap-2">
                <h3 className="text-[14px] font-bold text-primary">Lo que nos mandaste</h3>
                {feedback.map((f) => (
                  <div key={f.id} className="rounded-2xl bg-[#F3EFE7] p-3 text-[13.5px]">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                      <span className="font-semibold text-primary">{KIND_LABEL[f.kind]}</span>
                      <span>· {fmtDate(f.created_at)}</span>
                      <span className={cn("ml-auto rounded-full px-2 py-0.5 font-bold", STATUS_CLASS[f.status])}>
                        {STATUS_LABEL[f.status]}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-line">{f.message}</p>
                    {f.admin_reply && (
                      <p className="mt-2 rounded-xl bg-white p-2.5 text-[13px]">
                        <b className="text-[#4D8172]">SALUS:</b> {f.admin_reply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
