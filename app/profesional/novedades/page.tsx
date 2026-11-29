import { createClient } from "@/lib/supabase/server";
import { getOwnProfessionalCached } from "@/features/professionals/services/getOwnProfessionalCached";
import { ProfessionalPortal, type ProfileCheck } from "@/features/portal/components/ProfessionalPortal";

// Portal de novedades de cada profesional: avisos, paso a paso, novedades, próximos desarrollos
// y comentarios. "Tu perfil hoy" se calcula con sus datos reales.
export default async function ProfessionalNewsPage() {
  const supabase = await createClient();
  const professional = await getOwnProfessionalCached(supabase);

  // El layout ya filtra este caso y no renderiza children sin perfil; esto es solo para TS.
  if (!professional) return null;

  const { count: ruleCount } = await supabase
    .from("availability_rules")
    .select("id", { count: "exact", head: true })
    .eq("professional_id", professional.id);

  const perfil = "/profesional/perfil";
  const agenda = "/profesional/turnos";
  const checks: ProfileCheck[] = [
    { label: "Foto de perfil", ok: !!professional.photo_url, href: perfil, hint: "subí una foto" },
    {
      label: "Presentación en tus palabras",
      ok: (professional.description ?? "").trim().length >= 80,
      href: perfil,
      hint: "contá cómo trabajás",
    },
    {
      label: "Motivos de consulta",
      ok: (professional.consultation_reasons ?? []).length >= 3,
      href: perfil,
      hint: "elegí al menos 3",
    },
    ...(professional.profession === "psicologo"
      ? [
          {
            label: "Orientación",
            ok: (professional.orientations ?? []).length > 0,
            href: perfil,
            hint: "cargá tu enfoque",
          },
        ]
      : []),
    {
      label: "Valor de la sesión",
      ok: professional.consultation_fee != null,
      href: perfil,
      hint: "cargá el valor",
    },
    { label: "WhatsApp", ok: !!professional.whatsapp, href: perfil, hint: "cargá tu número" },
    { label: "Horario semanal", ok: (ruleCount ?? 0) > 0, href: agenda, hint: "cargá tus franjas" },
  ];

  return (
    <ProfessionalPortal
      professionalId={professional.id}
      firstName={professional.full_name.split(" ")[0]}
      checks={checks}
    />
  );
}
