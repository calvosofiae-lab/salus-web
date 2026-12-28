import { Suspense } from "react";
import { TeamSpace } from "@/features/team/components/TeamSpace";

export default function AdminTeamLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <TeamSpace />
      </Suspense>
      {children}
    </>
  );
}
