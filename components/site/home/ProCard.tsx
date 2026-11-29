"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/site/icons";
import { SlotChip, bookingHref } from "@/components/site/home/SlotChip";
import {
  attendsInPerson,
  attendsOnline,
  featuredLabel,
  formatFee,
  hasCoverage,
  orientationLabel,
  placeOf,
  proTitle,
} from "@/features/site/lib/format";
import type { SitePro, SiteSlot } from "@/features/site/types";

export function Stars({ pro }: { pro: SitePro }) {
  if (pro.rating == null || pro.reviewCount === 0) {
    return (
      <span className="rating" style={{ fontWeight: 500, color: "var(--muted)" }}>
        Sin reseñas todavía
      </span>
    );
  }
  return (
    <span className="rating">
      <Icon name="i-star" />
      {pro.rating.toFixed(1)}
      <span style={{ fontWeight: 500, color: "var(--muted)" }}>
        · {pro.reviewCount} {pro.reviewCount === 1 ? "reseña" : "reseñas"}
      </span>
    </span>
  );
}

export function WhereLine({ pro }: { pro: SitePro }) {
  const place = placeOf(pro);
  if (attendsInPerson(pro)) {
    return (
      <>
        <Icon name="i-pin" />
        <span>
          <b>Presencial</b>
          {place ? ` en ${place}` : ""}
          {attendsOnline(pro) ? " · también virtual" : ""}
        </span>
      </>
    );
  }
  return (
    <>
      <Icon name="i-video" />
      <span>
        <b>Virtual</b> · atención online
      </span>
    </>
  );
}

function NextSlots({ pro, slots }: { pro: SitePro; slots: SiteSlot[] }) {
  if (slots.length === 0) {
    return (
      <div className="nslots">
        <span className="lbl2">Próximos turnos</span>
        <span style={{ fontSize: 13, color: "var(--muted)" }}>
          Sin horarios esta semana · podés escribirle
        </span>
      </div>
    );
  }
  return (
    <div className="nslots">
      <span className="lbl2">Próximos turnos</span>
      {slots.slice(0, 3).map((s) => (
        <SlotChip key={`${s.date}-${s.time}`} proId={pro.id} slot={s} />
      ))}
    </div>
  );
}

export function ProCard({ pro, slots }: { pro: SitePro; slots: SiteSlot[] }) {
  const router = useRouter();
  const dest = featuredLabel(pro);
  const href = bookingHref(pro.id);
  const tags = pro.orientations.map(orientationLabel);

  return (
    <article
      className={`card${dest ? " dest" : ""}`}
      tabIndex={0}
      role="link"
      aria-label={`Ver perfil de ${pro.name}`}
      onClick={() => router.push(href)}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && router.push(href)}
    >
      <div className="card-top">
        <div className="card-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pro.photo} alt={pro.name} loading="lazy" />
          <span className="ok" title="Matrícula verificada">
            <Icon name="i-check" />
          </span>
        </div>
        <div>
          {dest && <span className="badge-dest">{dest}</span>}
          {pro.isNew && !dest && (
            <span className="badge-new">{pro.gender === "hombre" ? "Nuevo" : "Nueva"} en Salus</span>
          )}
          <h3>{pro.name}</h3>
          <div className="mat">
            {proTitle(pro)}
            {pro.license ? ` · ${pro.license}` : ""}
          </div>
          <Stars pro={pro} />
        </div>
      </div>
      <div className="loc">
        <WhereLine pro={pro} />
      </div>
      <NextSlots pro={pro} slots={slots} />
      <div className="tags">
        {tags.slice(0, 2).map((t) => (
          <span key={t} className="tag">
            {t}
          </span>
        ))}
        {tags.length > 2 && <span className="tag">+{tags.length - 2}</span>}
        {hasCoverage(pro) && <span className="tag gold">Obra social o reintegro</span>}
      </div>
      {pro.bio && <p className="bio">{pro.bio}</p>}
      <div className="card-foot">
        <div className="price">
          {pro.fee != null ? (
            <>
              <b>{formatFee(pro.fee)}</b>
              <small>por sesión</small>
            </>
          ) : (
            <small>Consultá el valor</small>
          )}
        </div>
        <span className="go">
          <Icon name="i-arrow" />
        </span>
      </div>
    </article>
  );
}
