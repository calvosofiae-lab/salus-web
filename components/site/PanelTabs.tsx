"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { cn } from "@/lib/utils";
import { lastNewsSeen } from "@/features/portal/lib/newsSeen";
import { TEAM_CHANGED_EVENT } from "@/features/team/constants";
import { getTeamPendingCount } from "@/repositories/teamRepository";
import { getLatestPostDate } from "@/repositories/portalRepository";
import { getProFeatures, type ProFeatures } from "@/repositories/myPracticeRepository";

export interface PanelTab {
  href: string;
  label: string;
  /** Muestra un punto si hay publicaciones del portal sin ver. */
  newsDot?: boolean;
  /** Muestra cuántos temas del equipo esperan mi respuesta. */
  teamPending?: boolean;
  /** Pestaña que Sofi y Cele prenden o apagan desde el panel admin. Oculta hasta confirmar. */
  feature?: keyof ProFeatures;
}

// Las pestañas con `feature` se muestran solo si la sección está prendida.
function useVisibleTabs(tabs: PanelTab[]) {
  const needs = tabs.some((t) => t.feature);
  const [features, setFeatures] = useState<ProFeatures | null>(null);
  useEffect(() => {
    if (!needs) return;
    getProFeatures()
      .then(setFeatures)
      .catch(() => setFeatures({ patients: false, income: false }));
  }, [needs]);
  return tabs.filter((t) => !t.feature || features?.[t.feature]);
}

function NewsDot() {
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    let latest: string | null = null;
    const check = () => {
      const seen = lastNewsSeen();
      setUnread(!!latest && (!seen || latest > seen));
    };
    getLatestPostDate()
      .then((d) => {
        latest = d;
        check();
      })
      .catch(() => {});
    window.addEventListener("salus:novedades:visto", check);
    return () => window.removeEventListener("salus:novedades:visto", check);
  }, []);
  if (!unread) return null;
  return (
    <span className="ml-1.5 inline-block size-2 rounded-full bg-[#E2B05C] align-middle" aria-label="(hay novedades)" />
  );
}

function TeamPendingCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const check = () => {
      getTeamPendingCount()
        .then(setCount)
        .catch(() => {});
    };
    check();
    window.addEventListener(TEAM_CHANGED_EVENT, check);
    return () => window.removeEventListener(TEAM_CHANGED_EVENT, check);
  }, []);
  if (!count) return null;
  return (
    <span
      className="ml-1.5 rounded-full bg-[#E2B05C] px-1.5 py-0.5 text-[11px] font-extrabold text-[#1B2F48]"
      aria-label={`(${count} para responder)`}
    >
      {count}
    </span>
  );
}

function ActiveAware({ tabs: all }: { tabs: PanelTab[] }) {
  const pathname = usePathname();
  const tabs = useVisibleTabs(all);
  return <TabLinks tabs={tabs} isActive={(t) => pathname === t.href || pathname.startsWith(`${t.href}/`)} />;
}

function TabLinks({ tabs, isActive }: { tabs: PanelTab[]; isActive: (t: PanelTab) => boolean }) {
  return (
    <>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={isActive(t) ? "page" : undefined}
          className={cn(
            "whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors",
            isActive(t)
              ? "bg-primary text-white"
              : "text-muted-foreground hover:bg-[#EEF4F1] hover:text-primary",
          )}
        >
          {t.label}
          {t.newsDot && <NewsDot />}
          {t.teamPending && <TeamPendingCount />}
        </Link>
      ))}
    </>
  );
}

/** Pestañas del panel. Con `static` no marca ninguna activa (es el fallback del prerender). */
export function PanelTabs({ tabs, static: isStatic = false }: { tabs: PanelTab[]; static?: boolean }) {
  return isStatic ? (
    <TabLinks tabs={tabs.filter((t) => !t.feature)} isActive={() => false} />
  ) : (
    <ActiveAware tabs={tabs} />
  );
}

export function PanelLogout() {
  const { logout } = useLogout();
  return (
    <button
      type="button"
      onClick={logout}
      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white hover:bg-[#13243a]"
    >
      <LogOut className="size-4" aria-hidden="true" />
      Cerrar sesión
    </button>
  );
}
