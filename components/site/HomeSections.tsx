"use client";

import { Icon } from "@/components/site/icons";
import { SALUS_EMAIL } from "@/components/site/SiteChrome";

export function HowItWorks() {
  return (
    <section className="sec" id="como-funciona" style={{ paddingTop: "clamp(40px,6vw,80px)" }}>
      <div className="wrap">
        <div className="sec-head center">
          <span className="eyebrow">Cómo funciona</span>
          <h2>
            Empezar terapia no tendría que ser{" "}
            <span className="serif" style={{ color: "var(--sage)" }}>
              difícil
            </span>
          </h2>
          <p className="lead">
            Tres pasos simples para pasar de “necesito ayuda” a tu primera sesión.
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <div className="num" style={{ background: "var(--sage)" }}>1</div>
            <h3>Contanos qué buscás</h3>
            <p>
              Filtrá por motivo de consulta, enfoque, modalidad y cobertura. O respondé tres
              preguntas y te sugerimos.
            </p>
          </div>
          <div className="step d1">
            <div className="num" style={{ background: "var(--gold)" }}>2</div>
            <h3>Conocé a quien te acompaña</h3>
            <p>
              Leé su perfil, su forma de trabajar, su matrícula y el valor de la sesión, con total
              transparencia.
            </p>
          </div>
          <div className="step d2">
            <div className="num" style={{ background: "var(--navy)" }}>3</div>
            <h3>Reservá tu turno</h3>
            <p>
              Elegí día y horario o escribile directo. Virtual o presencial, como te quede mejor.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function About() {
  return (
    <section className="sec about" id="nosotras" style={{ paddingTop: 0 }}>
      <div className="wrap about-grid">
        <div className="duo">
          <figure className="p a">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sofi.jpg" alt="Sofi" />
            <figcaption>Sofi</figcaption>
          </figure>
          <div className="link">
            <Icon name="i-heart" />
          </div>
          <figure className="p b">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/celes.jpg" alt="Cele" />
            <figcaption>Cele</figcaption>
          </figure>
        </div>
        <div>
          <span className="eyebrow">Quiénes somos</span>
          <h2 style={{ marginTop: 16 }}>
            Dos amigas, un{" "}
            <span className="serif" style={{ color: "var(--sage)" }}>
              desencuentro
            </span>{" "}
            que queríamos resolver
          </h2>
          <p>
            Somos Sofi y Cele. Trabajamos juntas hace años y vimos lo mismo una y otra vez: muchas
            personas deciden empezar terapia y no saben por dónde buscar, mientras muchísimas
            profesionales excelentes tienen lugar y les cuesta llegar a pacientes nuevos.
          </p>
          <p>
            SALUS es el punto de encuentro entre esas dos necesidades. Empezamos con psicología y
            psiquiatría, y vamos a sumar otras especialidades de la salud.
          </p>
          <p className="sign serif">Gracias por confiar en nosotras.</p>
        </div>
      </div>
    </section>
  );
}

export function JoinCta({ onToast }: { onToast: (m: string) => void }) {
  function copyMail() {
    const ok = () =>
      onToast(`Copiamos el mail: ${SALUS_EMAIL}. Escribinos y te respondemos a la brevedad.`);
    try {
      navigator.clipboard.writeText(SALUS_EMAIL).then(ok, () => onToast(`Escribinos a ${SALUS_EMAIL}`));
    } catch {
      onToast(`Escribinos a ${SALUS_EMAIL}`);
    }
  }

  return (
    <section id="sumate">
      <div className="wrap">
        <div className="pros">
          <div className="pros-grid">
            <div>
              <span className="eyebrow" style={{ color: "var(--gold)" }}>
                Para profesionales
              </span>
              <h2 style={{ margin: "16px 0 18px" }}>
                Hacé crecer tu práctica con{" "}
                <span className="serif" style={{ color: "#9cc7b9" }}>
                  pacientes que te buscan
                </span>
              </h2>
              <p className="lead">
                Si sos profesional de la salud mental matriculada o matriculado, sumate a una red
                cuidada, con un perfil que muestra quién sos y cómo trabajás.
              </p>
              <div className="btns">
                <button className="btn btn-light" type="button" onClick={copyMail}>
                  Quiero sumarme <Icon name="i-arrow" />
                </button>
                <a className="btn btn-line" href="/auth/login">
                  Ya soy parte · Ingresar
                </a>
              </div>
            </div>
            <div className="benefits">
              <Benefit icon="i-user" title="Un perfil que te representa">
                Tu foto, tu enfoque, tu formación y tus motivos de consulta, en tus palabras.
              </Benefit>
              <Benefit icon="i-cal" title="Turnos y consultas directas">
                Te escriben o reservan sin intermediarios.
              </Benefit>
              <Benefit icon="i-shield" title="Una red de confianza">
                Solo profesionales con matrícula verificada.
              </Benefit>
              <Benefit icon="i-chart" title="Más alcance">
                Llegá a personas de todo el país que buscan tu forma de trabajar.
              </Benefit>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Benefit({
  icon,
  title,
  children,
}: {
  icon: "i-user" | "i-cal" | "i-shield" | "i-chart";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="benefit">
      <span className="ic">
        <Icon name={icon} />
      </span>
      <div>
        <b>{title}</b>
        <span>{children}</span>
      </div>
    </div>
  );
}

const FAQ = [
  {
    q: "¿Cómo sé qué profesional elegir?",
    a: "Mirá su enfoque, los motivos de consulta con los que trabaja y cómo se presenta. Si tenés dudas, usá “Te ayudamos a elegir”. Lo más importante es que te sientas cómoda o cómodo: si después de unas sesiones no es así, está bien buscar a otra persona.",
  },
  {
    q: "¿Las profesionales están matriculadas?",
    a: "Sí. Cada perfil muestra su matrícula (nacional o provincial). Solo se suman profesionales con título y matrícula habilitante.",
  },
  {
    q: "¿Puedo usar mi obra social o prepaga?",
    a: "Algunas profesionales atienden por obra social y otras entregan factura para que pidas el reintegro. Lo ves en cada perfil con la etiqueta “Obra social o reintegro”.",
  },
  {
    q: "¿Qué pasa si estoy en una emergencia?",
    a: "SALUS no presta servicios de guardia ni atención inmediata. Ante una crisis comunicate al 107 o al 911, o acercate al centro de salud más cercano.",
  },
  {
    q: "¿Cuánto cuesta usar SALUS?",
    a: "Buscar y contactar profesionales es gratis. Pagás la sesión directamente a la profesional, al valor que ves en su perfil.",
  },
];

export function Faq() {
  return (
    <section className="sec">
      <div className="wrap">
        <div className="sec-head center">
          <span className="eyebrow">Preguntas frecuentes</span>
          <h2>Lo que nos suelen preguntar</h2>
        </div>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export const APPROACHES = [
  {
    key: "Psicoanálisis",
    title: "Psicoanálisis",
    color: "var(--sage)",
    body: (
      <>
        Trabaja con la palabra y lo que se repite sin que te des cuenta. No busca darte una
        técnica para calmar el síntoma, busca entender de dónde viene y qué función cumple en tu
        historia. <b>Ideal si querés un cambio estructural</b> y no solo aliviar el malestar del
        momento.
      </>
    ),
  },
  {
    key: "Cognitivo conductual",
    title: "Cognitivo conductual (TCC)",
    color: "var(--gold)",
    body: (
      <>
        Parte de que lo que pensás y lo que hacés están conectados. Se identifican pensamientos
        automáticos distorsionados y conductas de evitación, y se trabajan con registros,
        exposición graduada y reestructuración cognitiva.{" "}
        <b>Es estructurada, con objetivos medibles y duración acotada.</b>
      </>
    ),
  },
  {
    key: "Psicología integrativa",
    title: "Psicología integrativa",
    color: "var(--navy)",
    body: (
      <>
        No aplica una sola teoría. El/la terapeuta elige herramientas de distintas corrientes
        según tu motivo de consulta y tu momento.{" "}
        <b>Puede combinar trabajo emocional, cognitivo y corporal</b> en una misma sesión.
      </>
    ),
  },
  {
    key: "Conductual contextual",
    title: "Conductual contextual (ACT y DBT)",
    color: "var(--olive)",
    body: (
      <>
        No intenta eliminar el pensamiento o la emoción incómoda, sino cambiar tu relación con
        ella. <b>Muy indicada cuando hay desregulación emocional intensa</b>, impulsividad,
        autolesiones o vínculos muy inestables.
      </>
    ),
  },
  {
    key: "Sistémica",
    title: "Sistémica / Familiar",
    color: "var(--sage-2)",
    body: (
      <>
        No mira solo al individuo, mira el sistema: pareja, familia, trabajo. El síntoma se
        entiende como parte de un modo de relacionarse que se repite.{" "}
        <b>Se trabaja con la comunicación, los roles, los límites y los mandatos familiares.</b>
      </>
    ),
  },
  {
    key: "Gestalt",
    title: "Gestáltica",
    color: "var(--muted)",
    body: (
      <>
        Pone el foco en el aquí y ahora: qué sentís en el cuerpo, qué necesitás y qué estás
        evitando contactar. <b>Se trabaja mucho con la experiencia en sesión</b>, no solo con el
        relato del pasado.
      </>
    ),
  },
];
