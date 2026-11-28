import { Suspense } from "react";
import { PanelShell } from "@/components/site/PanelShell";
import { ProfessionalGate } from "./professional-gate";

const TABS = [
  { href: "/profesional/turnos", label: "Agenda" },
  { href: "/profesional/perfil", label: "Mi perfil" },
  { href: "/profesional/reportes", label: "Reportes" },
];

export default function ProfessionalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell title="PANEL PROFESIONAL" tabs={TABS}>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando...</p>}>
        <ProfessionalGate>{children}</ProfessionalGate>
      </Suspense>
    </PanelShell>
  );
}
