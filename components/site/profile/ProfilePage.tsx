"use client";

import { useEffect } from "react";
import Link from "next/link";
import { trackProfileView } from "@/features/site/lib/track";
import { Icon } from "@/components/site/icons";
import { Stars } from "@/components/site/home/ProCard";
import { BookingFlow } from "@/components/site/profile/BookingFlow";
import { PublishedReviews } from "@/features/reviews/components/PublishedReviews";
import {
  attendsInPerson,
  attendsOnline,
  featuredLabel,
  formatFee,
  hasCoverage,
  orientationLabel,
  placeOf,
  pronoun,
  proTitle,
} from "@/features/site/lib/format";
import type { SitePro, SiteSlot } from "@/features/site/types";

// Ficha pública del profesional (/profesionales/nombre-apellido-1a2b3c4d, ver profileUrl.ts). En la maqueta es un modal; acá es una
// página con el mismo diseño para que cada profesional tenga su link (lo usan los mails de
// cancelación y lo comparten las profesionales).
export function ProfilePage({
  pro,
  slots,
  slotsFailed = false,
  days,
  durationMinutes,
  links,
  preset,
  canonicalPath,
}: {
  pro: SitePro;
  /** Dirección con nombre de la ficha: si se entró por una vieja (con el id), se muestra esta. */
  canonicalPath: string;
  slots: SiteSlot[];
  slotsFailed?: boolean;
  days: string[];
  durationMinutes: number;
  links: {
    whatsapp: string | null;
    instagram: string | null;
    linkedin: string | null;
  };
  preset: { date?: string; time?: string; mode?: "virtual" | "presencial" };
}) {
  const dest = featuredLabel(pro);

  useEffect(() => {
    trackProfileView(pro.id);
  }, [pro.id]);

  // Si se entró por una dirección vieja (/profesionales/<id>), la barra del navegador pasa a
  // mostrar la dirección con nombre, sin recargar: así, si la copian para compartir, es la buena.
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (decodeURIComponent(pathname) !== canonicalPath) {
      // null y no history.state: así Next.js se entera del cambio y no vuelve a la dirección vieja
      // después de reservar (al ver su propio estado, lo ignoraba).
      window.history.replaceState(null, "", `${canonicalPath}${search}${hash}`);
    }
  }, [canonicalPath]);
  const place = placeOf(pro);
  const modality =
    attendsInPerson(pro) && attendsOnline(pro)
      ? "Virtual y presencial"
      : attendsInPerson(pro)
        ? "Presencial"
        : "Virtual";

  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Volver">
        <Link href="/#profesionales">
          <Icon name="i-arrow" style={{ transform: "rotate(180deg)" }} />
          Volver a profesionales
        </Link>
      </nav>
      <article className="sheet sheet-page">
        <div className="sheet-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pro.photo} alt={pro.name} />
          <div>
            <span className="eyebrow">
              {proTitle(pro)}
              {dest ? ` · ${dest}` : ""}
            </span>
            <h1 className="sheet-name">{pro.name}</h1>
            <div
              className="mat"
              style={{
                color: "var(--muted)",
                fontSize: 14,
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <span
                className="tag"
                style={{ display: "inline-flex", gap: 6, alignItems: "center" }}
              >
                <Icon name="i-shield" style={{ width: 13, height: 13 }} />
                Matrícula verificada
              </span>
              {pro.license}
            </div>
            <div style={{ marginTop: 8 }}>
              <Stars pro={pro} />
            </div>
            <div className="tags" style={{ marginTop: 12 }}>
              {pro.orientations.map((o) => (
                <span key={o} className="tag">
                  {orientationLabel(o)}
                </span>
              ))}
              {hasCoverage(pro) && (
                <span className="tag gold">Obra social o reintegro</span>
              )}
            </div>
          </div>
        </div>
        <div className="sheet-body">
          <BookingFlow
            pro={pro}
            initialSlots={slots}
            slotsFailed={slotsFailed}
            days={days}
            durationMinutes={durationMinutes}
            whatsappHref={links.whatsapp}
            preset={preset}
          />
          {pro.bio && (
            <div>
              <h4>Sobre {pronoun(pro)}</h4>
              <p style={{ fontSize: 16, whiteSpace: "pre-line" }}>{pro.bio}</p>
            </div>
          )}
          <div className="facts">
            <div className="fact">
              <small>Sesión</small>
              <b>{pro.fee != null ? formatFee(pro.fee) : "A consultar"}</b>
            </div>
            <div className="fact">
              <small>Modalidad</small>
              <b>{modality}</b>
            </div>
            <div className="fact">
              <small>{attendsInPerson(pro) ? "Consultorio" : "Desde"}</small>
              <b>{place || "A coordinar"}</b>
            </div>
          </div>
          {pro.reasons.length > 0 && (
            <div>
              <h4>Motivos de consulta</h4>
              <div className="tags">
                {pro.reasons.map((m) => (
                  <span key={m} className="tag navy">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
          {pro.insurances.length > 0 && (
            <div>
              <h4>Cobertura</h4>
              <p>{pro.insurances.join(" · ")}</p>
            </div>
          )}
          <div className="profile-reviews">
            <PublishedReviews professionalId={pro.id} />
          </div>
          {(links.whatsapp || links.instagram || links.linkedin) && (
            <div className="sheet-actions">
              {links.whatsapp && (
                <a
                  className="btn btn-ghost"
                  href={links.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Icon name="i-wa" style={{ color: "#25D366" }} />
                  Escribir por WhatsApp
                </a>
              )}
              {links.instagram && (
                <a
                  className="btn btn-ghost btn-sm"
                  href={links.instagram}
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram
                </a>
              )}
              {links.linkedin && (
                <a
                  className="btn btn-ghost btn-sm"
                  href={links.linkedin}
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn
                </a>
              )}
            </div>
          )}
          <p className="disc">
            Atención independiente bajo matrícula profesional habilitante.
          </p>
        </div>
      </article>
    </div>
  );
}
