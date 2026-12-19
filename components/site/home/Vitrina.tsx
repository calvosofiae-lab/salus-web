"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/site/icons";
import { Stars } from "@/components/site/home/ProCard";
import { SlotChip } from "@/components/site/home/SlotChip";
import { useSlowScroll } from "@/components/site/home/useSlowScroll";
import { professionalPath } from "@/features/site/lib/profileUrl";
import {
  attendsInPerson,
  featuredLabel,
  formatFee,
  isFeatured,
  orientationLabel,
  placeOf,
  proTitle,
} from "@/features/site/lib/format";
import type { SitePro, SiteSlot } from "@/features/site/types";

// Opción A de la maqueta: una franja propia con las destacadas (premium y destacada del mes).
// El orden es el rotativo del listado, con las del mes primero.
export function Vitrina({ pros, slots }: { pros: SitePro[]; slots: Record<string, SiteSlot[]> }) {
  const router = useRouter();
  const row = useRef<HTMLDivElement>(null);
  const featured = pros
    .filter(isFeatured)
    .sort((a, b) => Number(b.isFeaturedOfMonth) - Number(a.isFeaturedOfMonth));

  useSlowScroll(row, featured.length > 1);

  if (featured.length === 0) return null;

  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 320, behavior: "smooth" });

  return (
    <section className="vit" id="destacadas">
      <div className="wrap">
        <div className="vit-head">
          <div className="sec-head">
            <span className="eyebrow" style={{ color: "#A8782A" }}>
              Destacadas
            </span>
            <h2>
              Profesionales{" "}
              <span className="serif" style={{ color: "#B8862F" }}>
                destacadas
              </span>
            </h2>
          </div>
          {featured.length > 1 && (
            <div className="vit-nav">
              <button type="button" aria-label="Anteriores" onClick={() => scroll(-1)}>
                <Icon name="i-arrow" />
              </button>
              <button type="button" aria-label="Siguientes" onClick={() => scroll(1)}>
                <Icon name="i-arrow" />
              </button>
            </div>
          )}
        </div>
        <div className="vit-row" ref={row}>
          {featured.map((p) => {
            const first = slots[p.id]?.[0];
            const place = placeOf(p);
            const href = professionalPath(p);
            return (
              <article
                key={p.id}
                className="vcard"
                tabIndex={0}
                role="link"
                aria-label={`Ver perfil de ${p.name}`}
                onClick={() => router.push(href)}
                onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && router.push(href)}
              >
                <div className="ph">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.photo} alt={p.name} loading="lazy" />
                  <span className="seal">
                    <Icon name="i-star" />
                    {featuredLabel(p)}
                  </span>
                </div>
                <div className="bd">
                  <h3>{p.name}</h3>
                  <div className="sub">
                    {proTitle(p)} · {p.orientations[0] ? orientationLabel(p.orientations[0]) : "Clínica"}
                    {attendsInPerson(p) && place ? ` · ${place}` : ""}
                  </div>
                  <Stars pro={p} />
                  {first && (
                    <div className="nslots">
                      <span className="lbl2">Próximo turno</span>
                      <SlotChip pro={p} slot={first} />
                    </div>
                  )}
                  <div className="ft">
                    <b>{formatFee(p.fee)}</b>
                    <span className="btn btn-primary">Reservar</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
