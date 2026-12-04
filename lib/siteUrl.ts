// Dominio principal del proyecto en Vercel (en producción, salusprofesionales.com.ar). No se usa
// VERCEL_URL primero porque es la dirección propia de cada deploy, que Vercel protege con login:
// la imagen de vista previa de los links (WhatsApp, redes) no se podía ver.
const siteHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

/** Dirección base del sitio, sin barra final. */
export const siteUrl = siteHost ? `https://${siteHost}` : "http://localhost:3000";

// La copia de prueba (salus-web-testing) tiene profesionales inventadas: que Google no la
// indexe. Se decide por el nombre del sitio de prueba, así nunca puede afectar a la web real.
export const isTestSite = (siteHost ?? "").includes("salus-web-testing");

export const SITE_NAME = "SALUS · Red de Profesionales";

/** Lo que muestra Google debajo del título de la portada. */
export const SITE_DESCRIPTION =
  "Encontrá psicólogas, psicólogos y psiquiatras matriculados de CABA y todo el país. Mirá su perfil, el valor de la sesión y reservá tu turno online, virtual o presencial.";
