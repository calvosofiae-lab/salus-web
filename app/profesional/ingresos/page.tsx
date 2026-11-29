import { createClient } from "@/lib/supabase/server";
import { getOwnProfessionalCached } from "@/features/professionals/services/getOwnProfessionalCached";
import { MyIncome } from "@/features/practice/components/MyIncome";

// "Mis ingresos" (se prende o apaga desde el panel admin). Estimación con el valor de consulta.
export default async function ProfessionalIncomePage() {
  const supabase = await createClient();
  const professional = await getOwnProfessionalCached(supabase);

  // El layout ya filtra este caso y no renderiza children sin perfil; esto es solo para TS.
  if (!professional) return null;

  return (
    <MyIncome
      fee={professional.consultation_fee == null ? null : Number(professional.consultation_fee)}
      firstName={professional.full_name.split(" ")[0]}
    />
  );
}
