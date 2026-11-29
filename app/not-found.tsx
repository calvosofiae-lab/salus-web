import "@/app/salus-site.css";
import Link from "next/link";
import { IconSprite } from "@/components/site/icons";
import { SiteFooter, SiteNav } from "@/components/site/SiteChrome";

// Página para links que no existen o perfiles dados de baja, con el encabezado de la web.
export default function NotFound() {
  return (
    <div className="salus">
      <IconSprite />
      <SiteNav />
      <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#4D8172]">No encontrada</p>
        <h1 className="text-3xl font-bold text-primary">Esta página no existe</h1>
        <p className="text-muted-foreground">
          Puede que el perfil ya no esté disponible o que el link esté incompleto.
        </p>
        <Link
          href="/#profesionales"
          className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-[#13243a]"
        >
          Ver profesionales
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
