import "@/app/salus-site.css";
import { IconSprite } from "@/components/site/icons";
import { SiteNav } from "@/components/site/SiteChrome";

// Ingreso, recupero y cambio de contraseña: con el encabezado de la web y el fondo de la maqueta.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="salus">
      <IconSprite />
      <SiteNav />
      <main className="flex min-h-[calc(100svh-78px)] w-full items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
