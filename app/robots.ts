import type { MetadataRoute } from "next";
import { isTestSite, siteUrl } from "@/lib/siteUrl";

// /robots.txt: qué puede recorrer Google. Los paneles, el ingreso y las encuestas de valoración
// quedan afuera (igual piden sesión o un link personal). La copia de prueba no se indexa nada.
//
// Ojo con "/profesional": robots.txt compara por el comienzo de la dirección, así que bloquear
// "/profesional" también bloquearía las fichas públicas (/profesionales/...). Por eso se bloquea
// "/profesional/" y la dirección exacta "/profesional$".
export default function robots(): MetadataRoute.Robots {
  if (isTestSite) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/profesional/",
        "/profesional$",
        "/protected",
        "/auth/",
        "/api/",
        "/valoracion/",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
