import { professionalPath } from "@/features/site/lib/profileUrl";
import { orientationLabel, proTitle } from "@/features/site/lib/format";
import { profileDescription } from "@/features/site/lib/profileSeo";
import type { SitePro } from "@/features/site/types";
import { SITE_NAME, siteUrl } from "@/lib/siteUrl";

// Datos estructurados (schema.org) de la ficha: le dicen a Google, sin que tenga que adivinar,
// que la página es el perfil de una persona, su profesión, dónde atiende y a qué red pertenece.
// No llevan WhatsApp, redes ni nada que la ficha no muestre ya.
export function ProfileJsonLd({ pro }: { pro: SitePro }) {
  const url = `${siteUrl}${professionalPath(pro)}`;
  const photo = pro.photo.startsWith("http") ? pro.photo : `${siteUrl}${pro.photo}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: pro.name,
      jobTitle: proTitle(pro),
      description: profileDescription(pro, 300),
      image: photo,
      url,
      ...(pro.city || pro.province
        ? {
            address: {
              "@type": "PostalAddress",
              ...(pro.city ? { addressLocality: pro.city } : {}),
              ...(pro.province ? { addressRegion: pro.province } : {}),
              addressCountry: "AR",
            },
          }
        : {}),
      ...(pro.orientations.length ? { knowsAbout: pro.orientations.map(orientationLabel) } : {}),
      memberOf: { "@type": "Organization", name: SITE_NAME, url: siteUrl },
    },
  };

  return (
    <script
      type="application/ld+json"
      // "<" escapado: un texto de la profesional no puede cerrar la etiqueta.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
