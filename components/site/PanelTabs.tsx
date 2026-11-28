"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { cn } from "@/lib/utils";

export interface PanelTab {
  href: string;
  label: string;
}

function ActiveAware({ tabs }: { tabs: PanelTab[] }) {
  const pathname = usePathname();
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
        </Link>
      ))}
    </>
  );
}

/** Pestañas del panel. Con `static` no marca ninguna activa (es el fallback del prerender). */
export function PanelTabs({ tabs, static: isStatic = false }: { tabs: PanelTab[]; static?: boolean }) {
  return isStatic ? <TabLinks tabs={tabs} isActive={() => false} /> : <ActiveAware tabs={tabs} />;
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
