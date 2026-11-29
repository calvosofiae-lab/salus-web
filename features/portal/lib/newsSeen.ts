"use client";

// Cuándo vio la profesional las novedades por última vez (en este navegador), para mostrar un
// punto en la pestaña "Novedades" cuando hay algo publicado después.
const KEY = "salus:novedades:visto";

export function markNewsSeen() {
  try {
    localStorage.setItem(KEY, new Date().toISOString());
    window.dispatchEvent(new Event("salus:novedades:visto"));
  } catch {
    // Sin localStorage no se marca: el punto sigue apareciendo, no rompe nada.
  }
}

export function lastNewsSeen(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
