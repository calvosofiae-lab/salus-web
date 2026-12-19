import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { toSitePro } from "@/features/site/server/getHomeData";
import { getPublicProfessional } from "@/features/site/server/getPublicProfessional";
import { formatFee, orientationLabel, proTitle } from "@/features/site/lib/format";
import { getDefaultAvatar } from "@/lib/avatar";
import { profileWhere } from "@/features/site/lib/profileSeo";

// Imagen de la vista previa al compartir una ficha (WhatsApp, Instagram, Facebook, LinkedIn):
// foto, nombre, profesión, dónde atiende y valor de la sesión, con los colores de la web.
// Tipografías: instancias fijas de Plus Jakarta Sans y Fraunces (assets/fonts, licencia OFL).

export const alt = "Perfil de una profesional de SALUS";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = {
  cream: "#FAF7F2",
  navy: "#1B2F48",
  sage: "#4D8172",
  sageSoft: "#DBE8E3",
  muted: "#5B6875",
  gold: "#E2B05C",
  line: "#E6E1D8",
};

const fontsDir = join(process.cwd(), "assets/fonts");
const publicDir = join(process.cwd(), "public");

async function asDataUri(file: string, mime: string) {
  const data = await readFile(join(publicDir, file));
  return `data:${mime};base64,${data.toString("base64")}`;
}

// Las fotos se leen acá y no en ImageResponse: si una falta o no responde, la vista previa sale
// con el avatar en vez de cortarse. Solo se leen las del almacenamiento propio.
async function photoDataUri(photo: string, gender: string | null) {
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (storage && photo.startsWith(`${storage}/storage/`)) {
    try {
      const response = await fetch(photo, { signal: AbortSignal.timeout(5000) });
      const type = response.headers.get("content-type") ?? "";
      if (response.ok && type.startsWith("image/")) {
        const data = Buffer.from(await response.arrayBuffer());
        return `data:${type};base64,${data.toString("base64")}`;
      }
    } catch {
      // Sigue con el avatar.
    }
  }
  const avatar = photo.startsWith("/") ? photo : getDefaultAvatar(gender);
  return asDataUri(avatar.slice(1), "image/svg+xml");
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [professional, medium, bold, serif, logo] = await Promise.all([
    getPublicProfessional(id),
    readFile(join(fontsDir, "PlusJakartaSans-Medium.ttf")),
    readFile(join(fontsDir, "PlusJakartaSans-Bold.ttf")),
    readFile(join(fontsDir, "Fraunces-MediumItalic.ttf")),
    asDataUri("logo-mark.png", "image/png"),
  ]);

  const fonts = [
    { name: "Jakarta", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Jakarta", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Fraunces", data: serif, weight: 500 as const, style: "italic" as const },
  ];

  // Sin profesional (dirección mal escrita o dada de baja): la imagen general de SALUS.
  if (!professional) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: C.cream,
            fontFamily: "Jakarta",
            fontSize: 64,
            fontWeight: 700,
            color: C.navy,
            gap: 32,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={logo} width={140} height={140} />
          SALUS
        </div>
      ),
      { ...size, fonts },
    );
  }

  const pro = toSitePro(professional);
  const photo = await photoDataUri(pro.photo, professional.gender);
  const tags = pro.orientations.slice(0, 3).map(orientationLabel);
  const nameSize = pro.name.length > 28 ? 58 : pro.name.length > 20 ? 68 : 78;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: C.cream,
          fontFamily: "Jakarta",
          color: C.navy,
          position: "relative",
        }}
      >
        {/* Círculos suaves de fondo, como los de la portada. */}
        <div
          style={{
            position: "absolute",
            right: -160,
            top: -160,
            width: 620,
            height: 620,
            borderRadius: 620,
            background: C.sageSoft,
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 330,
            bottom: -120,
            width: 260,
            height: 260,
            borderRadius: 260,
            border: `2px solid ${C.line}`,
          }}
        />

        <div style={{ display: "flex", alignItems: "center", padding: "0 80px", gap: 64, width: "100%" }}>
          <div
            style={{
              display: "flex",
              width: 360,
              height: 360,
              borderRadius: 360,
              padding: 10,
              background: "#fff",
              border: `6px solid ${C.sage}`,
              flexShrink: 0,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img
              src={photo}
              width={328}
              height={328}
              style={{ borderRadius: 328, objectFit: "cover" }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                fontSize: 24,
                fontWeight: 700,
                letterSpacing: 3,
                color: C.sage,
                textTransform: "uppercase",
              }}
            >
              {proTitle(pro)}
              {pro.license ? ` · ${pro.license}` : ""}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: nameSize,
                fontWeight: 700,
                lineHeight: 1.05,
                marginTop: 14,
                letterSpacing: -1.5,
              }}
            >
              {pro.name}
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "Fraunces",
                fontStyle: "italic",
                fontSize: 36,
                color: C.sage,
                marginTop: 14,
              }}
            >
              {profileWhere(pro) === "online" ? "Atención online" : `Atiende ${profileWhere(pro)}`}
            </div>
            {tags.length > 0 && (
              <div style={{ display: "flex", gap: 10, marginTop: 26, flexWrap: "wrap" }}>
                {tags.map((t) => (
                  <div
                    key={t}
                    style={{
                      display: "flex",
                      fontSize: 22,
                      fontWeight: 500,
                      padding: "8px 18px",
                      borderRadius: 40,
                      background: "#fff",
                      border: `1px solid ${C.line}`,
                      color: C.navy,
                    }}
                  >
                    {t}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 34 }}>
              {pro.fee != null && (
                <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>
                  {formatFee(pro.fee)}
                  <span style={{ fontSize: 22, fontWeight: 500, color: C.muted, marginLeft: 8, alignSelf: "flex-end", marginBottom: 3 }}>
                    por sesión
                  </span>
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  fontSize: 22,
                  fontWeight: 700,
                  padding: "10px 22px",
                  borderRadius: 40,
                  background: C.navy,
                  color: "#fff",
                }}
              >
                Reservá tu turno
              </div>
            </div>
          </div>
        </div>

        {/* Marca abajo a la izquierda. */}
        <div
          style={{
            position: "absolute",
            left: 80,
            bottom: 34,
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 6,
            color: C.navy,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={logo} width={40} height={40} />
          SALUS
          <span style={{ fontWeight: 500, letterSpacing: 1, color: C.muted, fontSize: 20, marginLeft: 6 }}>
            salusprofesionales.com.ar
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: 1200,
            height: 10,
            display: "flex",
            background: `linear-gradient(90deg, ${C.sage}, ${C.gold})`,
          }}
        />
      </div>
    ),
    { ...size, fonts },
  );
}
