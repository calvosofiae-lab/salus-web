import { createClient } from "@/lib/supabase/server";
import { getOwnProfessionalCached } from "@/features/professionals/services/getOwnProfessionalCached";
import { MyPatients } from "@/features/practice/components/MyPatients";

// "Mis pacientes" (se prende o apaga desde el panel admin). Si está apagada, la base no devuelve
// datos y la pantalla lo avisa.
export default async function ProfessionalPatientsPage() {
  const supabase = await createClient();
  const professional = await getOwnProfessionalCached(supabase);

  // El layout ya filtra este caso y no renderiza children sin perfil; esto es solo para TS.
  if (!professional) return null;

  return <MyPatients professionalId={professional.id} />;
}
