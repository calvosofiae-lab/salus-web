import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { SessionProvider } from "@/features/auth/components/SessionProvider";
import "./globals.css";

// Dominio principal del proyecto en Vercel (en producción, salusprofesionales.com.ar). Antes se
// usaba VERCEL_URL, la dirección propia de cada deploy, que Vercel protege con login: la imagen
// de vista previa de los links (WhatsApp, redes) no se podía ver.
const siteHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
const defaultUrl = siteHost ? `https://${siteHost}` : "http://localhost:3000";

// La copia de prueba (salus-web-testing) tiene profesionales inventadas: que Google no la
// indexe. Se decide por el nombre del sitio de prueba, así nunca puede afectar a la web real.
const isTestSite = (siteHost ?? "").includes("salus-web-testing");

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  ...(isTestSite ? { robots: { index: false, follow: false } } : {}),
  title: "SALUS - Red de Profesionales",
  description: "Red de Profesionales de la Salud Mental",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: "/favicon.png",
  },
};

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  display: "swap",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

// Itálica de los títulos del rediseño ("el encuentro", "difícil"...).
const fraunces = Fraunces({
  variable: "--font-fraunces",
  display: "swap",
  subsets: ["latin"],
  style: ["italic"],
  weight: ["400", "500"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${plusJakartaSans.className} ${plusJakartaSans.variable} ${fraunces.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <SessionProvider>{children}</SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
