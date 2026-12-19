import { NextResponse, type NextRequest } from "next/server";
import { parseProfessionalParam, professionalPath } from "@/features/site/lib/profileUrl";

/**
 * Direcciones viejas de las fichas (/profesionales/<id completo>), que están en mails ya enviados
 * y links compartidos: se pasan a la dirección con nombre antes de abrir la página.
 *
 * Tiene que ser acá y no en la ficha. Si la dirección cambia con la página ya abierta, Next.js lo
 * toma como otra página: al reservar la arma de cero y se pierde el "¡Listo, tu turno quedó
 * reservado!".
 *
 * Solo consulta la base con esas direcciones viejas. Si algo falla devuelve null y la ficha se
 * abre igual: acepta las dos direcciones.
 */
export async function redirectOldProfileUrl(request: NextRequest): Promise<NextResponse | null> {
  const match = /^\/profesionales\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!match || (request.method !== "GET" && request.method !== "HEAD")) return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !key) return null;

  try {
    const param = parseProfessionalParam(match[1]);
    if (param?.kind !== "uuid") return null;
    const response = await fetch(
      `${supabaseUrl}/rest/v1/professionals?select=full_name&is_active=eq.true&id=eq.${param.id}`,
      { headers: { apikey: key }, signal: AbortSignal.timeout(3000) },
    );
    if (!response.ok) return null;
    const [row] = (await response.json()) as { full_name: string | null }[];
    if (!row?.full_name) return null;
    const url = request.nextUrl.clone();
    url.pathname = professionalPath({ id: param.id, name: row.full_name });
    return NextResponse.redirect(url, 307);
  } catch {
    return null;
  }
}
