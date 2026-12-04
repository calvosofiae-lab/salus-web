// Dirección pública de cada profesional: /profesionales/maria-soledad-ardiles-2f702984.
//
// El nombre es para que se lea bien al compartirla y ayude en Google; los 8 caracteres del final
// son el comienzo de su id, que nunca cambia. Así no hace falta una columna nueva en la base: si
// la profesional cambia su nombre, la dirección vieja sigue funcionando (se busca por el id) y la
// página avisa a Google cuál es la dirección actual.
//
// Las direcciones viejas con el id completo (/profesionales/2f702984-345b-…), que están en mails
// ya enviados y links compartidos, también siguen funcionando.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^(?:([a-z0-9]+(?:-[a-z0-9]+)*)-)?([0-9a-f]{8})$/;

export const SHORT_ID_LENGTH = 8;

/** "María Soledad Ardiles" → "maria-soledad-ardiles". */
export function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export function professionalSlug(pro: { id: string; name: string }): string {
  const name = slugifyName(pro.name);
  const shortId = pro.id.slice(0, SHORT_ID_LENGTH).toLowerCase();
  return name ? `${name}-${shortId}` : shortId;
}

export function professionalPath(pro: { id: string; name: string }): string {
  return `/profesionales/${professionalSlug(pro)}`;
}

export type ProfessionalParam =
  | { kind: "uuid"; id: string }
  | { kind: "slug"; shortId: string; namePart: string };

/** Lee el segmento de la dirección. null si no es ni un id ni una dirección con nombre. */
export function parseProfessionalParam(raw: string): ProfessionalParam | null {
  const value = decodeURIComponent(raw).toLowerCase();
  if (UUID_RE.test(value)) return { kind: "uuid", id: value };
  const match = SLUG_RE.exec(value);
  if (match) return { kind: "slug", shortId: match[2], namePart: match[1] ?? "" };
  return null;
}

/**
 * Rango de ids que empiezan con esos 8 caracteres. Los uuid se comparan byte a byte, así que
 * todos los que empiezan igual quedan entre estos dos valores.
 */
export function shortIdRange(shortId: string): [string, string] {
  return [
    `${shortId}-0000-0000-0000-000000000000`,
    `${shortId}-ffff-ffff-ffff-ffffffffffff`,
  ];
}
