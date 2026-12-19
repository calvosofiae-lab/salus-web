"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const SECTIONS = [
  { hash: "#profesionales", label: "Profesionales" },
  { hash: "#como-funciona", label: "Cómo funciona" },
  { hash: "#enfoques", label: "Enfoques" },
  { hash: "#nosotras", label: "Quiénes somos" },
  { hash: "#sumate", label: "Soy profesional" },
];

export const SALUS_EMAIL = "salusprofesionales@gmail.com";

// Las secciones son anclas de la portada: fuera de ella se antepone "/". Se pasa como prop (y
// no con usePathname) para que el encabezado se pueda prerenderizar en rutas dinámicas.
function sectionHref(onHome: boolean) {
  return (hash: string) => (onHome ? hash : `/${hash}`);
}

export function UrgentBar() {
  return (
    <div className="urgent" role="note">
      <div className="wrap">
        <span className="pulse" />
        <span className="urgent-long">
          SALUS no presta servicios de guardia. Ante una crisis o emergencia comunicate al{" "}
          <b>107</b> o al <b>911</b>, o acercate al centro de salud más cercano.
        </span>
        {/* En el celular, una sola línea y los números se tocan para llamar. El texto completo
            sigue en el pie y en las preguntas frecuentes. */}
        <span className="urgent-short">
          ¿Emergencia? Llamá al <a href="tel:107">107</a> o al <a href="tel:911">911</a>
          <span className="urgent-note"> · SALUS no es guardia</span>
        </span>
      </div>
    </div>
  );
}

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="SALUS, inicio">
      {/* Logo real de SALUS (public/logo-mark.png, sacado de favicon.png con fondo transparente). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-mark.png"
        alt=""
        className="brand-mark"
        style={
          footer
            ? { width: 44, height: 44, background: "#FAF7F2", borderRadius: "50%", padding: 4 }
            : undefined
        }
      />
      <span className="brand-word">
        <b>SALUS</b>
        <small>RED DE PROFESIONALES</small>
      </span>
    </Link>
  );
}

export function SiteNav({ onHome = false }: { onHome?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const href = sectionHref(onHome);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <header className={`nav${scrolled ? " scrolled" : ""}`}>
        <div className="wrap">
          <Brand />
          <nav className="links" aria-label="Secciones">
            {SECTIONS.map((s) => (
              <a key={s.hash} href={href(s.hash)}>
                {s.label}
              </a>
            ))}
          </nav>
          <div className="nav-cta">
            <Link
              href="/auth/login"
              className="btn btn-ghost btn-sm"
              title="Acceso para profesionales y administradores"
            >
              Ingresar
            </Link>
            <a href={href("#profesionales")} className="btn btn-primary btn-sm">
              Encontrar<span className="long">&nbsp;profesional</span>
            </a>
            <button
              type="button"
              className="menu-btn"
              aria-label="Abrir menú"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M4 7h16M4 12h16M4 17h10"
                  stroke="#1B2F48"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-menu${menuOpen ? " open" : ""}`} aria-hidden={!menuOpen}>
        <button
          type="button"
          className="menu-btn close"
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        >
          ×
        </button>
        {SECTIONS.map((s) => (
          <a key={s.hash} href={href(s.hash)} onClick={() => setMenuOpen(false)}>
            {s.label}
          </a>
        ))}
        <Link href="/auth/login" onClick={() => setMenuOpen(false)}>
          Ingresar
        </Link>
      </div>
    </>
  );
}

export function SiteFooter({ onHome = false }: { onHome?: boolean }) {
  const href = sectionHref(onHome);
  return (
    <footer>
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Brand footer />
            <p style={{ marginTop: 18, fontSize: 14.5, maxWidth: "34ch" }}>
              Impulsamos el encuentro más importante: el de una persona que necesita ayuda con la
              profesional adecuada para acompañarla.
            </p>
          </div>
          <div>
            <h5>Pacientes</h5>
            <ul>
              <li>
                <a href={href("#profesionales")}>Buscar profesional</a>
              </li>
              <li>
                <a href={href("#enfoques")}>Enfoques</a>
              </li>
              <li>
                <a href={href("#como-funciona")}>Cómo funciona</a>
              </li>
            </ul>
          </div>
          <div>
            <h5>SALUS</h5>
            <ul>
              <li>
                <a href={href("#nosotras")}>Quiénes somos</a>
              </li>
              <li>
                <a href={href("#sumate")}>Sumate como profesional</a>
              </li>
              <li style={{ userSelect: "all" }}>{SALUS_EMAIL}</li>
            </ul>
          </div>
          <div className="sos">
            <b>¿Estás en una emergencia?</b>SALUS no presta servicios de guardia. Comunicate
            ahora:
            <div className="nums">
              <a href="tel:107">107</a>
              <a href="tel:911">911</a>
            </div>
          </div>
        </div>
        <div className="legal">
          <span>© SALUS · Red de Profesionales. Todos los derechos reservados.</span>
          <a href="/terminos-salus.pdf" target="_blank" rel="noreferrer">
            Términos y Condiciones de Uso
          </a>
        </div>
      </div>
    </footer>
  );
}

/** Aviso flotante breve ("Copiamos el mail..."). */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3200);
    return () => clearTimeout(t);
  }, [message]);
  const node = (
    <div className={`toast${message ? " show" : ""}`} role="status" aria-live="polite">
      {message}
    </div>
  );
  return { toast: setMessage, toastNode: node };
}
