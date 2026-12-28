import { createClient } from "@/lib/supabase/client";
import type { Database, TeamTopicStatus } from "@/types/database";

// Espacio del equipo (migración 20261227010000). Los permisos los controla la base: solo admins,
// y cada integrante escribe con su propio usuario.

type Tables = Database["public"]["Tables"];
export type TeamTopic = Tables["team_topics"]["Row"];
export type TeamResponse = Tables["team_responses"]["Row"];
export type TeamComment = Tables["team_comments"]["Row"];
export type TeamAttachment = Tables["team_attachments"]["Row"];
export type TeamMember = { id: string; name: string };

export interface TeamSpaceData {
  me: string;
  members: TeamMember[];
  topics: TeamTopic[];
  responses: TeamResponse[];
  comments: TeamComment[];
  attachments: TeamAttachment[];
}

const BUCKET = "team-files";
const FILE_URL_SECONDS = 60 * 60;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const FILE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

async function currentUserId(): Promise<string> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw new Error("No hay una sesión iniciada.");
  return data.session.user.id;
}

export async function getTeamSpace(): Promise<TeamSpaceData> {
  const supabase = createClient();
  const [me, members, topics, responses, comments, attachments] = await Promise.all([
    currentUserId(),
    supabase.rpc("get_team_members"),
    supabase.from("team_topics").select("*").order("created_at", { ascending: false }),
    supabase.from("team_responses").select("*"),
    supabase.from("team_comments").select("*").order("created_at"),
    supabase.from("team_attachments").select("*").order("created_at"),
  ]);
  for (const r of [members, topics, responses, comments, attachments]) if (r.error) throw r.error;
  return {
    me,
    members: members.data ?? [],
    topics: topics.data ?? [],
    responses: responses.data ?? [],
    comments: comments.data ?? [],
    attachments: attachments.data ?? [],
  };
}

/** Temas para revisar que creó otra persona y que todavía no respondí. */
export function pendingForMe(data: Pick<TeamSpaceData, "me" | "topics" | "responses">): TeamTopic[] {
  const answered = new Set(data.responses.filter((r) => r.user_id === data.me).map((r) => r.topic_id));
  return data.topics.filter(
    (t) => t.status === "revisar" && t.created_by !== data.me && !answered.has(t.id),
  );
}

export async function getTeamPendingCount(): Promise<number> {
  const supabase = createClient();
  const me = await currentUserId();
  const [topics, responses] = await Promise.all([
    supabase.from("team_topics").select("*").eq("status", "revisar"),
    supabase.from("team_responses").select("*").eq("user_id", me),
  ]);
  if (topics.error) throw topics.error;
  if (responses.error) throw responses.error;
  return pendingForMe({ me, topics: topics.data, responses: responses.data }).length;
}

export async function createTopic(topic: { title: string; body: string; options: string[] }): Promise<string> {
  const { data, error } = await createClient().from("team_topics").insert(topic).select("id").single();
  if (error) throw error;
  return data.id;
}

export async function updateTopic(
  id: string,
  changes: { title?: string; body?: string; status?: TeamTopicStatus },
): Promise<void> {
  const { error } = await createClient().from("team_topics").update(changes).eq("id", id);
  if (error) throw error;
}

export async function deleteTopic(id: string): Promise<void> {
  const { error } = await createClient().from("team_topics").delete().eq("id", id);
  if (error) throw error;
}

export async function saveResponse(topicId: string, answer: string): Promise<void> {
  const { error } = await createClient()
    .from("team_responses")
    .upsert({ topic_id: topicId, user_id: await currentUserId(), answer });
  if (error) throw error;
}

export async function addComment(topicId: string, body: string): Promise<string> {
  const { data, error } = await createClient()
    .from("team_comments")
    .insert({ topic_id: topicId, body })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await createClient().from("team_comments").delete().eq("id", id);
  if (error) throw error;
}

export async function addLink(topicId: string, url: string): Promise<void> {
  const { error } = await createClient()
    .from("team_attachments")
    .insert({ topic_id: topicId, url, label: url.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 200) });
  if (error) throw error;
}

export async function uploadFile(topicId: string, file: File, commentId: string | null = null): Promise<void> {
  const supabase = createClient();
  const extension = FILE_EXTENSIONS[file.type];
  if (!extension) throw new Error("Solo se pueden subir imágenes o PDF.");
  const path = `${topicId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { error: rowError } = await supabase.from("team_attachments").insert({
    topic_id: topicId,
    comment_id: commentId,
    label: (file.name || `captura.${extension}`).slice(0, 200),
    file_path: path,
    mime_type: file.type,
  });
  if (rowError) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw rowError;
  }
}

/** Borra los archivos del bucket. Si falla, queda un archivo suelto que nadie ve: no se corta. */
export async function removeFiles(attachments: TeamAttachment[]): Promise<void> {
  const paths = attachments.flatMap((a) => (a.file_path ? [a.file_path] : []));
  if (!paths.length) return;
  const { error } = await createClient().storage.from(BUCKET).remove(paths);
  if (error) console.error("No se pudieron borrar los archivos:", error);
}

/** Links temporales para ver los archivos: { file_path: url }. */
export async function getFileUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await createClient().storage.from(BUCKET).createSignedUrls(paths, FILE_URL_SECONDS);
  if (error) throw error;
  return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}
