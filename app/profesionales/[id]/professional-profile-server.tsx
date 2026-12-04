import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfilePage } from "@/components/site/profile/ProfilePage";
import {
  addDaysIso,
  isoDateInArgentina,
} from "@/features/appointments/lib/date";
import { toSitePro } from "@/features/site/server/getHomeData";
import type { SiteSlot } from "@/features/site/types";
import { buildWhatsappLink } from "@/lib/whatsapp";
import { buildInstagramLink, buildLinkedinLink } from "@/lib/social";
import { getPublicProfessional } from "@/features/site/server/getPublicProfessional";
import { professionalPath } from "@/features/site/lib/profileUrl";
import { ProfileJsonLd } from "./profile-json-ld";

/** La reserva muestra dos semanas de horarios; más adelante se consulta fecha por fecha. */
const BOOKING_DAYS = 14;

function pick(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function ProfessionalProfileServer({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id: param }, query] = await Promise.all([params, searchParams]);
  const professional = await getPublicProfessional(param);
  if (!professional) notFound();
  const id = professional.id;

  const supabase = await createClient();

  const today = isoDateInArgentina(new Date());
  const days = Array.from({ length: BOOKING_DAYS }, (_, i) =>
    addDaysIso(today, i),
  );
  const { data: free, error: slotsError } = await supabase.rpc(
    "get_upcoming_slots",
    {
      p_professional_ids: [id],
      p_from: today,
      p_days: BOOKING_DAYS,
    },
  );
  const slots: SiteSlot[] = (free ?? []).map((s) => ({
    date: s.slot_date,
    time: s.start_time.slice(0, 5),
    modality: s.modality,
  }));
  if (slotsError)
    console.error("Ficha: no se pudieron traer los horarios", slotsError);

  // Si llega desde la portada con el próximo turno de alguien que no tiene en estas dos semanas
  // (?fecha= más adelante), se traen también los horarios de ese día para que quede elegido.
  const presetDate = pick(query.fecha);
  if (
    presetDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(presetDate) &&
    presetDate > days[days.length - 1]
  ) {
    const { data: extra } = await supabase.rpc("get_upcoming_slots", {
      p_professional_ids: [id],
      p_from: presetDate,
      p_days: 1,
    });
    for (const s of extra ?? []) {
      slots.push({ date: s.slot_date, time: s.start_time.slice(0, 5), modality: s.modality });
    }
  }

  const whatsappHref = professional.whatsapp
    ? buildWhatsappLink(
        professional.whatsapp,
        professional.whatsapp_country,
        "Hola, ¿cómo estás? Encontré tu perfil en Salus y me gustaría consultar por tu disponibilidad para coordinar un turno. ¡Gracias!",
      )
    : null;

  const mode = pick(query.modalidad);
  const date = pick(query.fecha);
  const time = pick(query.hora);

  const pro = toSitePro(professional);

  return (
    <>
    <ProfileJsonLd pro={pro} />
    <ProfilePage
      pro={pro}
      canonicalPath={professionalPath(pro)}
      slots={slots}
      slotsFailed={!!slotsError}
      days={days}
      durationMinutes={professional.slot_duration_minutes ?? 60}
      links={{
        whatsapp: whatsappHref,
        instagram: professional.instagram_url
          ? buildInstagramLink(professional.instagram_url)
          : null,
        linkedin: professional.linkedin_url
          ? buildLinkedinLink(professional.linkedin_url)
          : null,
      }}
      preset={{
        date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
        time: time && /^\d{2}:\d{2}$/.test(time) ? time : undefined,
        mode: mode === "virtual" || mode === "presencial" ? mode : undefined,
      }}
    />
    </>
  );
}
