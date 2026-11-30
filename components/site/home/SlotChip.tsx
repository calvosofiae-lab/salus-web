"use client";

import Link from "next/link";
import { Icon } from "@/components/site/icons";
import { dayShortWithMonth } from "@/features/site/lib/format";
import type { SiteSlot } from "@/features/site/types";

export function bookingHref(proId: string, slot?: SiteSlot, mode?: "virtual" | "presencial") {
  const base = `/profesionales/${proId}`;
  if (!slot) return base;
  const q = new URLSearchParams({ fecha: slot.date, hora: slot.time });
  const m = mode ?? (slot.modality === "ambas" ? undefined : slot.modality);
  if (m) q.set("modalidad", m);
  return `${base}?${q.toString()}#reservar`;
}

const MODE_CLASS = { virtual: "v", presencial: "p", ambas: "a" } as const;
const MODE_TITLE = {
  virtual: "Virtual",
  presencial: "Presencial",
  ambas: "Virtual o presencial",
} as const;

export function ModeIcon({ modality }: { modality: SiteSlot["modality"] }) {
  if (modality === "ambas") {
    return (
      <>
        <Icon name="i-video" />
        <Icon name="i-pin" />
      </>
    );
  }
  return <Icon name={modality === "virtual" ? "i-video" : "i-pin"} />;
}

/** Un horario libre: lleva directo a la reserva con ese día y hora elegidos. */
export function SlotChip({
  proId,
  slot,
  label,
  className = "",
}: {
  proId: string;
  slot: SiteSlot;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href={bookingHref(proId, slot)}
      className={`ns ${MODE_CLASS[slot.modality]} ${className}`.trim()}
      title={MODE_TITLE[slot.modality]}
      onClick={(e) => e.stopPropagation()}
    >
      <ModeIcon modality={slot.modality} />
      {label ?? `${dayShortWithMonth(slot.date)} · ${slot.time}`}
    </Link>
  );
}

export function modeClass(m: SiteSlot["modality"]) {
  return MODE_CLASS[m];
}

export function modeTitle(m: SiteSlot["modality"]) {
  return MODE_TITLE[m];
}
