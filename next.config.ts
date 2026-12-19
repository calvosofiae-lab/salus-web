import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : "";

// 'unsafe-eval' solo en dev: el HMR de Next usa eval() para los bundles de webpack.
const csp = [
  "default-src 'self'",
  // challenges.cloudflare.com: captcha Turnstile de la reserva (components/turnstile-widget.tsx).
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // En la compu de desarrollo las fotos salen del Supabase local, que es http.
  `img-src 'self' data: https:${isDev ? ` ${supabaseOrigin}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin}`.trim(),
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Permite abrir el servidor de desarrollo desde otro dispositivo de la misma red (ej. probar
  // en el celular) usando la IP que imprime `next dev` en "Network:". Sin esto, Next.js bloquea
  // los recursos de dev (JS, HMR) pedidos desde un host distinto de localhost por seguridad.
  allowedDevOrigins: isDev ? ["192.168.100.2"] : undefined,
  // Dirección corta para compartir con las profesionales: /novedades lleva a su portal (si no
  // hay sesión, el proxy pide ingresar y después vuelve ahí).
  async redirects() {
    return [{ source: "/novedades", destination: "/profesional/novedades", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
