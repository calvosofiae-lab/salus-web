"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { getTeamSpace, pendingForMe, type TeamSpaceData } from "@/repositories/teamRepository";
import { STATUS, STATUS_ORDER, TEAM_CHANGED_EVENT } from "@/features/team/constants";
import type { TeamTopicStatus } from "@/types/database";
import { NewTopicForm } from "./NewTopicForm";
import { TopicDetail } from "./TopicDetail";
import { card, fmtDate, main, mini, StatusChip } from "./ui";

const HOME = "/admin/equipo";

// Vive en el layout de /admin/equipo: al pasar de un tema a otro cambia la dirección (que es la
// que llega por mail) sin volver a cargar la lista.
export function TeamSpace() {
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const [data, setData] = useState<TeamSpaceData | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<"" | TeamTopicStatus>("");
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getTeamSpace());
      setFailed(false);
      window.dispatchEvent(new Event(TEAM_CHANGED_EVENT));
    } catch (err) {
      console.error("Espacio del equipo:", err);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
    // Al volver a la pestaña del navegador se trae lo que hayan escrito las demás.
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  if (!data) {
    return failed ? (
      <p className="text-sm text-red-600">No pudimos cargar el espacio del equipo. Probá recargar la página.</p>
    ) : (
      <p className="text-sm text-muted-foreground">Cargando…</p>
    );
  }

  const selected = data.topics.find((t) => t.id === params.id);
  const pending = new Set(pendingForMe(data).map((t) => t.id));
  const shown = data.topics.filter((t) => !filter || t.status === filter);
  const detailOpen = creating || !!params.id;
  const nameOf = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? "Equipo";

  return (
    <div className="flex flex-col gap-5">
      <div className={cn("flex flex-wrap items-end justify-between gap-3", detailOpen && "max-lg:hidden")}>
        <div>
          <h1 className="text-3xl font-bold text-primary">Equipo</h1>
          <p className="text-[15px] text-muted-foreground">
            Propuestas, pedidos y novedades de la web. Solo lo ve el equipo de SALUS.
          </p>
        </div>
        <button type="button" className={main} onClick={() => { setCreating(true); setNotice(null); }}>
          Nuevo tema
        </button>
      </div>
      {failed && <p className="text-sm text-red-600">No pudimos actualizar. Probá recargar la página.</p>}
      {notice && <p role="alert" className="rounded-xl bg-[#FDF0D5] px-4 py-2 text-sm text-[#7a5518]">{notice}</p>}

      <div className="grid items-start gap-5 lg:grid-cols-[340px_1fr]">
        <section aria-label="Temas" className={cn("grid gap-3", detailOpen && "max-lg:hidden")}>
          <div className="flex flex-wrap gap-1.5">
            {(["", ...STATUS_ORDER] as const).map((s) => {
              const count = s ? data.topics.filter((t) => t.status === s).length : data.topics.length;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={filter === s}
                  onClick={() => setFilter(s)}
                  className={cn(mini, filter === s && "border-primary bg-primary text-white")}
                >
                  {s ? STATUS[s].filter : "Todos"} · {count}
                </button>
              );
            })}
          </div>
          {shown.length === 0 && (
            <p className={cn(card, "text-sm text-muted-foreground")}>
              {filter ? "No hay temas con ese estado." : "Todavía no hay temas. Empezá con “Nuevo tema”."}
            </p>
          )}
          {shown.map((t) => {
            const notes = data.comments.filter((c) => c.topic_id === t.id).length;
            const active = !creating && t.id === selected?.id;
            return (
              <Link
                key={t.id}
                href={`${HOME}/${t.id}`}
                scroll={false}
                aria-current={active ? "true" : undefined}
                onClick={() => { setCreating(false); setNotice(null); }}
                className={cn(
                  "rounded-2xl border-[1.5px] bg-white px-4 py-3 transition-colors hover:border-[#4D8172]",
                  active ? "border-[#4D8172] ring-2 ring-[#E3EFEA]" : "border-[#E6E1D8]",
                )}
              >
                <b className="block break-words text-[15px] text-primary">{t.title}</b>
                <span className="text-[12.5px] text-muted-foreground">
                  {nameOf(t.created_by)} · {fmtDate(t.created_at)}
                  {notes > 0 && ` · ${notes} ${notes === 1 ? "anotación" : "anotaciones"}`}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <StatusChip status={t.status} />
                  {pending.has(t.id) && (
                    <span className="rounded-full bg-[#E2B05C] px-2.5 py-0.5 text-[12px] font-bold text-[#1B2F48]">
                      Falta tu respuesta
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </section>

        <div className={cn("min-w-0", !detailOpen && "max-lg:hidden")}>
          {creating ? (
            <NewTopicForm
              onCancel={() => setCreating(false)}
              onCreated={async (id, warning) => {
                await load();
                setCreating(false);
                setNotice(warning);
                router.push(`${HOME}/${id}`, { scroll: false });
              }}
            />
          ) : selected ? (
            <TopicDetail key={selected.id} topic={selected} data={data} onChanged={load} onClose={() => router.push(HOME, { scroll: false })} />
          ) : (
            <div className={cn(card, "text-sm text-muted-foreground")}>
              {params.id ? (
                <>
                  Este tema ya no existe.{" "}
                  <Link href={HOME} className="font-semibold text-primary underline">
                    Ver todos
                  </Link>
                </>
              ) : (
                "Elegí un tema de la lista para verlo y responder."
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
