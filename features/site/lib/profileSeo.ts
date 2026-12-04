// Textos de cada ficha para Google y para la vista previa al compartir el link (WhatsApp, redes).
import {
  attendsInPerson,
  attendsOnline,
  formatFee,
  orientationLabel,
  placeOf,
  proTitle,
} from "@/features/site/lib/format";
import type { SitePro } from "@/features/site/types";

/** "en Anisacate, Córdoba", "online" o "en CABA y online". */
export function profileWhere(pro: SitePro): string {
  const place = placeOf(pro);
  const inPerson = attendsInPerson(pro) && !!place;
  if (inPerson && attendsOnline(pro)) return `en ${place} y online`;
  if (inPerson) return `en ${place}`;
  return "online";
}

/** "Psicóloga en Anisacate, Córdoba", "Psicólogo online" o "Psiquiatra en CABA y online". */
export function profileHeadline(pro: SitePro): string {
  return `${proTitle(pro)} ${profileWhere(pro)}`;
}

export function profileTitle(pro: SitePro): string {
  return `${pro.name} · ${profileHeadline(pro)} | SALUS`;
}

/**
 * Lo que muestra Google debajo del título (hasta ~160 caracteres): matrícula, orientación,
 * modalidad y valor, y después el comienzo de su presentación.
 */
export function profileDescription(pro: SitePro, max = 160): string {
  const modality =
    attendsInPerson(pro) && attendsOnline(pro)
      ? "Atención virtual y presencial"
      : attendsInPerson(pro)
        ? "Atención presencial"
        : "Atención virtual";
  const facts = [
    `${proTitle(pro)}${pro.license ? ` ${pro.license}` : ""}`,
    pro.orientations.length ? pro.orientations.slice(0, 2).map(orientationLabel).join(" y ") : "",
    modality,
    pro.fee != null ? `Sesión ${formatFee(pro.fee)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const base = `${facts}. Reservá tu turno en SALUS.`;
  const bio = pro.bio.replace(/\s+/g, " ").trim();
  if (!bio || base.length + 2 >= max) return base;
  const room = max - base.length - 1;
  const excerpt = bio.length <= room ? bio : `${bio.slice(0, room - 1).replace(/\s+\S*$/, "")}…`;
  return `${base} ${excerpt}`;
}
