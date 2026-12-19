import "server-only";

import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Professional } from "@/features/professionals/types";
import {
  parseProfessionalParam,
  shortIdRange,
  slugifyName,
} from "@/features/site/lib/profileUrl";

// Profesional activa a partir del segmento de la dirección (/profesionales/<esto>): acepta la
// dirección con nombre (maria-soledad-ardiles-2f702984) y la vieja con el id completo.
//
// cache() de React: la ficha, sus metadatos (título para Google y WhatsApp) y su imagen para
// compartir piden lo mismo en el mismo request; así se consulta la base una sola vez.
//
// Cliente sin cookies: son datos públicos, los mismos que ve cualquier visita sin sesión.
export const getPublicProfessional = cache(
  async (rawParam: string): Promise<Professional | null> => {
    const parsed = parseProfessionalParam(rawParam);
    if (!parsed) return null;

    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );

    let query = supabase.from("professionals").select("*").eq("is_active", true);
    if (parsed.kind === "uuid") {
      query = query.eq("id", parsed.id);
    } else {
      const [from, to] = shortIdRange(parsed.shortId);
      query = query.gte("id", from).lte("id", to);
    }

    const { data, error } = await query.limit(100);
    if (error) {
      console.error("Ficha: no se pudo leer la profesional", error);
      return null;
    }
    const rows = data ?? [];
    if (rows.length <= 1 || parsed.kind === "uuid") return rows[0] ?? null;

    // Dos profesionales con los mismos 8 primeros caracteres de id (muy raro con ids al azar; en
    // la base de prueba pasa siempre): desempata el nombre. Si ninguno coincide, mejor "no
    // encontrada" que mostrar la ficha de otra persona.
    return rows.find((r) => slugifyName(r.full_name ?? "") === parsed.namePart) ?? null;
  },
);
