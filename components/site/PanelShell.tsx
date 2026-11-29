import Link from "next/link";
import { Suspense } from "react";
import { IconSprite } from "@/components/site/icons";
import { PanelLogout, PanelTabs, type PanelTab } from "@/components/site/PanelTabs";
import { cn } from "@/lib/utils";

export type { PanelTab };

// Encabezado de los paneles de profesional y admin con el estilo de la maqueta ("app-top"):
// marca, "Volver a la web", "Cerrar sesión" y pestañas en píldora. Las pestañas leen la ruta
// actual, así que van dentro de <Suspense> para no frenar el prerender de rutas dinámicas.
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
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F1EB]">
      <IconSprite />
      <header className="border-b border-border bg-white pt-2.5">
        <div className={cn("mx-auto flex min-h-[54px] items-center justify-between gap-3 px-5", width)}>
          <Link href="/" className="flex items-center gap-3" aria-label="SALUS, ir a la web">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" alt="" className="size-9" />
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
            <PanelLogout />
          </div>
        </div>
        <nav
          aria-label="Secciones del panel"
          className={cn("mx-auto flex gap-1.5 overflow-x-auto px-5 pb-3 pt-2", width)}
        >
          <Suspense fallback={<PanelTabs tabs={tabs} static />}>
            <PanelTabs tabs={tabs} />
          </Suspense>
        </nav>
      </header>
      <main className={cn("mx-auto w-full flex-1 p-5 sm:p-6", width)}>{children}</main>
    </div>
  );
}
