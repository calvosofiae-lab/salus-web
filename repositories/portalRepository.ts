import { createClient } from "@/lib/supabase/client";
import type { Database, FeedbackKind, FeedbackStatus, PortalPostKind } from "@/types/database";

// Portal de novedades (migración 20261201000000). Los permisos los controla la base: cualquier
// usuario con sesión lee lo publicado, solo admins publican, y cada profesional ve y manda solo
// sus comentarios.

export type PortalPost = Database["public"]["Tables"]["portal_posts"]["Row"];
export type Feedback = Database["public"]["Tables"]["professional_feedback"]["Row"];
export type FeedbackWithProfessional = Feedback & { professionals: { full_name: string } | null };

export async function getPortalPosts(): Promise<PortalPost[]> {
  const { data, error } = await createClient()
    .from("portal_posts")
    .select("*")
    .order("pinned", { ascending: false })
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Fecha de la publicación más nueva ya visible (para el aviso de "hay novedades"). */
export async function getLatestPostDate(): Promise<string | null> {
  const { data, error } = await createClient()
    .from("portal_posts")
    .select("published_at")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  return data?.[0]?.published_at ?? null;
}

export async function savePortalPost(
  post: { id?: string; kind: PortalPostKind; title: string; body: string; pinned: boolean; published_at: string },
): Promise<void> {
  const supabase = createClient();
  const { id, ...fields } = post;
  const { error } = id
    ? await supabase
        .from("portal_posts")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id)
    : await supabase.from("portal_posts").insert(fields);
  if (error) throw error;
}

export async function deletePortalPost(id: string): Promise<void> {
  const { error } = await createClient().from("portal_posts").delete().eq("id", id);
  if (error) throw error;
}

export async function getOwnFeedback(professionalId: string): Promise<Feedback[]> {
  const { data, error } = await createClient()
    .from("professional_feedback")
    .select("*")
    .eq("professional_id", professionalId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function sendFeedback(professionalId: string, kind: FeedbackKind, message: string): Promise<void> {
  const { error } = await createClient()
    .from("professional_feedback")
    .insert({ professional_id: professionalId, kind, message: message.trim() });
  if (error) throw error;
}

export async function getAllFeedback(): Promise<FeedbackWithProfessional[]> {
  const { data, error } = await createClient()
    .from("professional_feedback")
    .select("*, professionals(full_name)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  // Los tipos de la base están escritos a mano y no declaran la relación con professionals.
  return (data ?? []) as unknown as FeedbackWithProfessional[];
}

export async function updateFeedback(
  id: string,
  changes: { status?: FeedbackStatus; admin_reply?: string | null },
): Promise<void> {
  const { error } = await createClient()
    .from("professional_feedback")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
