import "@/app/salus-site.css";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toSitePro } from "@/features/site/server/getHomeData";
import { getPublicProfessional } from "@/features/site/server/getPublicProfessional";
import { professionalPath } from "@/features/site/lib/profileUrl";
import { profileDescription, profileTitle } from "@/features/site/lib/profileSeo";

// Título, descripción y dirección oficial de cada ficha: es lo que muestran Google y la vista
// previa del link en WhatsApp (la imagen sale de opengraph-image.tsx, en esta misma carpeta).
// `canonical` hace que Google junte las direcciones viejas (con el id) en la dirección con nombre.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const professional = await getPublicProfessional(id);
  // Para Google y WhatsApp los metadatos se resuelven antes de mandar la página, así que esto
  // les devuelve un 404 de verdad (a una persona le muestra la página de "no encontrada").
  if (!professional) notFound();

  const pro = toSitePro(professional);
  const path = professionalPath(pro);
  const title = profileTitle(pro);
  const description = profileDescription(pro);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${pro.name} · SALUS`,
      description,
      url: path,
      type: "profile",
      siteName: "SALUS · Red de Profesionales",
      locale: "es_AR",
    },
    twitter: { card: "summary_large_image", title: `${pro.name} · SALUS`, description },
  };
}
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
