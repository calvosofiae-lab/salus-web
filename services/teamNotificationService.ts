"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getServerSession } from "@/features/auth/services/sessionService";
import { buildTeamEmail, htmlToPlainText } from "@/lib/email/templates";
import { sendTransactionalEmail } from "@/lib/email/resendClient";
import { siteUrl } from "@/lib/siteUrl";

export type TeamEvent =
  | { type: "topic"; topicId: string }
  | { type: "comment"; commentId: string }
  | { type: "response"; topicId: string }
  | { type: "published"; topicId: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Aviso por mail al resto del equipo. Se llama después de guardar y nunca lanza: si el mail
// falla, lo guardado queda igual.
//
// Es una Server Action (endpoint POST público): del navegador solo llega un id. Se revalida que
// quien llama sea admin, el texto se lee de la base y solo se avisa de algo propio.
export async function notifyTeam(event: TeamEvent): Promise<void> {
  const context = "notifyTeam";
  try {
    const session = await getServerSession();
    if (!session || session.role !== "admin") {
      console.error(`${context}: llamada sin sesión de admin, se ignora.`);
      return;
    }
    const me = session.user.id;
    const admin = createAdminClient();

    let topicId: string;
    let text = "";
    if (event.type === "comment") {
      if (!UUID.test(event.commentId)) return;
      const { data } = await admin.from("team_comments").select("*").eq("id", event.commentId).maybeSingle();
      if (!data || data.author_id !== me) return;
      topicId = data.topic_id;
      text = data.body;
    } else {
      if (!UUID.test(event.topicId)) return;
      topicId = event.topicId;
    }

    const { data: topic } = await admin.from("team_topics").select("*").eq("id", topicId).maybeSingle();
    if (!topic) return;

    if (event.type === "topic") {
      if (topic.created_by !== me) return;
      text = topic.body;
    } else if (event.type === "response") {
      const { data } = await admin
        .from("team_responses")
        .select("*")
        .eq("topic_id", topicId)
        .eq("user_id", me)
        .maybeSingle();
      if (!data) return;
      text = data.answer;
    } else if (event.type === "published" && topic.status !== "publicado") {
      return;
    }

    const { data: team, error } = await admin.from("profiles").select("*").eq("role", "admin");
    if (error) throw error;

    const actor = session.profile.full_name?.trim() || session.user.email?.split("@")[0] || "El equipo";
    const message = buildTeamEmail({
      type: event.type,
      actor,
      topicTitle: topic.title,
      text,
      url: `${siteUrl}/admin/equipo/${topic.id}`,
    });

    // Las respuestas le llegan solo a quien creó el tema; el resto, a todo el equipo.
    const recipients = team.filter(
      (p) => p.id !== me && (event.type !== "response" || p.id === topic.created_by),
    );
    for (const { id } of recipients) {
      try {
        const { data } = await admin.auth.admin.getUserById(id);
        if (!data.user?.email) continue;
        await sendTransactionalEmail({
          to: data.user.email,
          subject: message.subject,
          html: message.html,
          text: htmlToPlainText(message.html),
        });
      } catch (err) {
        console.error(`${context}: no salió el aviso a ${id}:`, err instanceof Error ? err.message : err);
      }
    }
  } catch (err) {
    console.error(`${context}:`, err instanceof Error ? err.message : err);
  }
}
