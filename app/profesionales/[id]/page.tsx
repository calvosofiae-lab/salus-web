import "@/app/salus-site.css";
import { Suspense } from "react";
import { IconSprite } from "@/components/site/icons";
import { SiteFooter, SiteNav, UrgentBar } from "@/components/site/SiteChrome";
import { ProfessionalProfileServer } from "./professional-profile-server";

export default function ProfessionalPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="salus">
      <IconSprite />
      <UrgentBar />
      <SiteNav />
      <main className="profile-page">
        <Suspense
          fallback={
            <div className="wrap">
              <p className="lead" style={{ padding: "60px 0" }}>
                Cargando perfil…
              </p>
            </div>
          }
        >
          <ProfessionalProfileServer params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
