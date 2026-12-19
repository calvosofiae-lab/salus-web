"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { getPublishedReviewComments } from "@/repositories/reviewsRepository";
import type { PublishedReviewComment } from "@/features/reviews/types";

const PAGE_SIZE = 3;

function formatMonthYear(createdAt: string): string {
  return new Date(createdAt).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

// Comentarios de pacientes aprobados por el admin. Anónimos a propósito: en salud mental no
// corresponde mostrar quién atendió a quién. Si no hay ninguno aprobado, no se muestra nada.
export function PublishedReviews({ professionalId }: { professionalId: string }) {
  const [reviews, setReviews] = useState<PublishedReviewComment[]>([]);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    getPublishedReviewComments(professionalId)
      .then((data) => {
        if (!cancelled) setReviews(data);
      })
      .catch((err) => console.error("Error cargando opiniones:", err));
    return () => {
      cancelled = true;
    };
  }, [professionalId]);

  if (reviews.length === 0) return null;

  return (
    <section className="rv">
      <h4>Lo que cuentan sus pacientes</h4>
      <ul className="rv-list">
        {reviews.slice(0, visible).map((review) => (
          <li key={review.id} className="rv-item">
            <p className="rv-text">“{review.comment.trim()}”</p>
            <div className="rv-foot">
              <span className="rv-stars" aria-label={`${review.rating} de 5 estrellas`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <svg key={i} viewBox="0 0 24 24" className={i < review.rating ? "on" : ""} aria-hidden="true">
                    <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" />
                  </svg>
                ))}
              </span>
              <span>Paciente de SALUS · {formatMonthYear(review.created_at)}</span>
            </div>
          </li>
        ))}
      </ul>
      {reviews.length > visible && (
        <button
          type="button"
          className="rv-more"
          onClick={() => setVisible((v) => v + PAGE_SIZE)}
        >
          Ver más experiencias
        </button>
      )}
      <p className="rv-note">
        <Info aria-hidden="true" />
        Experiencias compartidas por personas usuarias de SALUS que autorizaron su publicación
        anónima. El equipo las revisa antes de publicarlas para resguardar la privacidad.
      </p>
    </section>
  );
}
