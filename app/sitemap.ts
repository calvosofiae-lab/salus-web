import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { professionalPath } from "@/features/site/lib/profileUrl";
import { siteUrl } from "@/lib/siteUrl";

// /sitemap.xml: la lista de páginas públicas para Google (portada + la ficha de cada profesional
// activa, con su dirección con nombre). Se rearma como mucho una vez por hora; una profesional
// nueva aparece sola, sin tocar nada.
async function activeProfessionals() {
  "use cache";
  cacheLife("hours");

  // Esta página se arma durante el build. Las vistas previas de Vercel no tienen las variables
  // de la base: ahí queda solo la portada, en vez de cortarse todo el build.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.warn("sitemap: faltan las variables de Supabase, sale sin las fichas");
    return [];
  }

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase
    .from("professionals")
    .select("id, full_name")
    .eq("is_active", true)
    .order("id");
  if (error) {
    console.error("sitemap: no se pudieron leer las profesionales", error);
    return [];
  }
  return data ?? [];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pros = await activeProfessionals();
  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    ...pros.map((p) => ({
      url: `${siteUrl}${professionalPath({ id: p.id, name: p.full_name ?? "" })}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
