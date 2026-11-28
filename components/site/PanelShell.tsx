"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { IconSprite } from "@/components/site/icons";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { cn } from "@/lib/utils";

export interface PanelTab {
  href: string;
  label: string;
  /** Si es true, la pestaña queda activa solo en esa ruta exacta (no en sus subrutas). */
  exact?: boolean;
}

// Encabezado de los paneles de profesional y admin con el estilo de la maqueta ("app-top"):
// marca, quién está, "Volver a la web", "Cerrar sesión" y pestañas en píldora.
export function PanelShell({
  title,
  tabs,
  children,
  width = "max-w-6xl",
}: {
  title: string;
  tabs: PanelTab[];
  children: React.ReactNode;
  width?: string;
}) {
  const pathname = usePathname();
  const { logout } = useLogout();

  const isActive = (t: PanelTab) =>
    t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F1EB]">
      <IconSprite />
      <header className="border-b border-border bg-white pt-2.5">
        <div className={cn("mx-auto flex min-h-[54px] items-center justify-between gap-3 px-5", width)}>
          <Link href="/" className="flex items-center gap-3" aria-label="SALUS, ir a la web">
            <svg className="size-9" aria-hidden="true">
              <use href="#mark" />
            </svg>
            <span className="grid leading-none">
              <b className="text-[17px] font-medium tracking-[.42em] text-primary">SALUS</b>
              <small className="mt-1 text-[8px] font-semibold tracking-[.32em] text-muted-foreground">
                {title}
              </small>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden rounded-full border-[1.5px] border-[rgba(27,47,72,.18)] px-4 py-2 text-[13px] font-bold text-primary hover:border-primary sm:inline-flex"
            >
              Volver a la web
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white hover:bg-[#13243a]"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
        <nav
          aria-label="Secciones del panel"
          className={cn("mx-auto flex gap-1.5 overflow-x-auto px-5 pb-3 pt-2", width)}
        >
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
        </nav>
      </header>
      <main className={cn("mx-auto w-full flex-1 p-5 sm:p-6", width)}>{children}</main>
    </div>
  );
}
