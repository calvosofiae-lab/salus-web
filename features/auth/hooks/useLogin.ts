"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getOwnProfile } from "@/repositories/profilesRepository";
import { getErrorMessage } from "@/lib/errors";

// Ruta a la que volver después de ingresar (?next=). Solo rutas internas del panel que
// corresponde al rol: nunca una dirección externa ni de otro panel.
function safeNext(role: string): string | null {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !/^\/(admin|profesional)(\/[a-z0-9-]+)*$/.test(next)) return null;
  const prefix = role === "admin" ? "/admin" : "/profesional";
  return next === prefix || next.startsWith(`${prefix}/`) ? next : null;
}

export function useLogin() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  async function login(email: string, password: string) {
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;

      const profile = await getOwnProfile(supabase);
      if (!profile) {
        throw new Error("No se encontró un perfil asociado a este usuario.");
      }

      router.push(safeNext(profile.role) ?? (profile.role === "admin" ? "/admin" : "/profesional"));
    } catch (err) {
      setError(getErrorMessage(err, "Ocurrió un error al iniciar sesión"));
    } finally {
      setIsLoading(false);
    }
  }

  return { login, error, isLoading };
}
