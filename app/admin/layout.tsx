import { PanelShell } from "@/components/site/PanelShell";

const TABS = [
  { href: "/admin/tablero", label: "Tablero" },
  { href: "/admin/rotacion", label: "Rotación" },
  { href: "/admin/profesionales", label: "Profesionales" },
  { href: "/admin/novedades", label: "Novedades" },
  { href: "/admin/reportes", label: "Reportes" },
  { href: "/admin/equipo", label: "Equipo", teamPending: true },
  { href: "/admin/cuenta", label: "Mi cuenta" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell title="EQUIPO SALUS" tabs={TABS} width="max-w-6xl">
      {children}
    </PanelShell>
  );
}
