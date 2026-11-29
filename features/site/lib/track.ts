"use client";

import { createClient } from "@/lib/supabase/client";
import type { Json } from "@/types/database";

// Medición anónima para el Tablero (migración 20261130000000): no guarda IP, navegador ni nada
// que identifique a la persona. Cada evento se cuenta una sola vez por pestaña, para que
// recargar la página no infle los números.

function once(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    // Sin sessionStorage (modo privado estricto): se cuenta igual.
  }
  return true;
}

function send(kind: "home_view" | "profile_view" | "search", professionalId?: string, filters?: Json) {
  createClient()
    .rpc("log_site_event", {
      p_kind: kind,
      p_professional_id: professionalId ?? null,
      p_filters: filters ?? null,
    })
    .then(({ error }) => {
      if (error) console.warn("track:", error.message);
    });
}

export function trackHomeView() {
  if (once("salus:home_view")) send("home_view");
}

export function trackProfileView(professionalId: string) {
  if (once(`salus:profile_view:${professionalId}`)) send("profile_view", professionalId);
}

/** Filtros usados en una búsqueda. El texto libre no se guarda: solo si se usó. */
export function trackSearch(filters: Record<string, string>) {
  const used = Object.fromEntries(Object.entries(filters).filter(([, v]) => v && v !== "all"));
  if (Object.keys(used).length === 0) return;
  if (once(`salus:search:${JSON.stringify(used)}`)) send("search", undefined, used);
}
