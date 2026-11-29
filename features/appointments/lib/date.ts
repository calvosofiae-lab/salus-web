function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function formatLongDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = capitalize(date.toLocaleDateString("es-AR", { weekday: "long" }));
  const monthName = capitalize(date.toLocaleDateString("es-AR", { month: "long" }));
  return `${weekday} ${String(day).padStart(2, "0")} ${monthName} ${year}`;
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// "Hoy" en Argentina, igual en el servidor (UTC) y en el navegador: si cada uno usara su propio
// reloj, entre las 21 y las 24 no coincidirían y React avisaría que la página no hidrata.
export function todayIso(): string {
  return isoDateInArgentina(new Date());
}

// month es 0-11 (como Date), no 1-12.
export function getMonthBounds(year: number, month: number): { start: string; end: string } {
  return {
    start: toISODate(new Date(year, month, 1)),
    end: toISODate(new Date(year, month + 1, 0)),
  };
}

// Turno cuya fecha+hora de inicio ya pasó -- decide si se puede marcar 'realizado'/'no_asistio'
// (no tiene sentido antes de que el turno ocurra).
export function isPastDateTime(isoDate: string, time: string): boolean {
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime() <= Date.now();
}

export function formatMonthYear(year: number, month: number): string {
  const label = new Date(year, month, 1).toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
  });
  return capitalize(label);
}

// Los turnos se cargan en hora de Argentina, pero el server (Vercel) corre en UTC: a partir de
// las 21:00 de Argentina, todayIso() en el server ya devuelve el día siguiente. Lo que corre
// sin un navegador detrás (el cron de recordatorios) usa estas en vez de todayIso().
const ARGENTINA_TIME_ZONE = "America/Argentina/Buenos_Aires";

// en-CA formatea como YYYY-MM-DD.
export function isoDateInArgentina(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: ARGENTINA_TIME_ZONE });
}

export function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
