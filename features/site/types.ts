import type { SlotModality } from "@/types/database";

// Lo que la web pública necesita de cada profesional activo. Es un recorte de la fila de
// `professionals` (sin WhatsApp ni redes: esos datos se muestran solo en la ficha).
export interface SitePro {
  id: string;
  name: string;
  profession: string;
  gender: string | null;
  license: string;
  fee: number | null;
  province: string | null;
  city: string | null;
  modality: string[];
  coverage: string[];
  insurances: string[];
  reasons: string[];
  orientations: string[];
  rating: number | null;
  reviewCount: number;
  isPremium: boolean;
  isFeaturedOfMonth: boolean;
  /** Se sumó en los últimos 30 días o el equipo la impulsó: lleva la etiqueta "Nueva en Salus". */
  isNew: boolean;
  photo: string;
  bio: string;
}

// Un horario libre. `date` es YYYY-MM-DD y `time` HH:MM (hora argentina).
export interface SiteSlot {
  date: string;
  time: string;
  modality: SlotModality;
}

export interface HomeData {
  pros: SitePro[];
  /** Próximos horarios libres por profesional (id → horarios ordenados). */
  slots: Record<string, SiteSlot[]>;
  /** Días que cubre `slots` (YYYY-MM-DD), desde hoy. */
  days: string[];
}
