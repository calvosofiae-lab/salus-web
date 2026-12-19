import "./salus-site.css";
import { Suspense } from "react";
import { IconSprite } from "@/components/site/icons";
import { SiteFooter, SiteNav, UrgentBar } from "@/components/site/SiteChrome";
import { HomeClient } from "@/components/site/home/HomeClient";
import { getHomeData } from "@/features/site/server/getHomeData";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/siteUrl";

// Datos estructurados de la portada: le dicen a Google qué es SALUS (nombre, logo, contacto).
const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organizacion`,
      name: SITE_NAME,
      alternateName: "SALUS",
      url: siteUrl,
      logo: `${siteUrl}/logo-salus.png`,
      email: "salusprofesionales@gmail.com", // el mismo de SALUS_EMAIL (SiteChrome, componente de cliente)
      description: SITE_DESCRIPTION,
      areaServed: { "@type": "Country", name: "Argentina" },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#sitio`,
      name: SITE_NAME,
      url: siteUrl,
      inLanguage: "es-AR",
      publisher: { "@id": `${siteUrl}/#organizacion` },
    },
  ],
};

async function HomeContent() {
  const data = await getHomeData();
  return <HomeClient data={data} />;
}

function HomeLoading() {
  return (
    <section className="hero" aria-busy="true">
      <div className="wrap hero-grid">
        <div>
          <span className="eyebrow">Red de profesionales de la salud mental</span>
          <h1>
            <span className="line">
              <span>Impulsamos</span>
            </span>
            <span className="line">
              <span>
                el <span className="serif">encuentro</span>
              </span>
            </span>
            <span className="line">
              <span>más importante.</span>
            </span>
          </h1>
          <p className="lead">Cargando profesionales…</p>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="salus">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd).replace(/</g, "\\u003c") }}
      />
      <IconSprite />
      <UrgentBar />
      <SiteNav onHome />
      <main>
        <Suspense fallback={<HomeLoading />}>
          <HomeContent />
        </Suspense>
      </main>
      <SiteFooter onHome />
    </div>
  );
}
