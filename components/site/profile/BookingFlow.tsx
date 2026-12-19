"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/site/icons";
import { ModeIcon, modeClass } from "@/components/site/home/SlotChip";
import {
  isTurnstileEnabled,
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "@/components/turnstile-widget";
import { useBookAppointment } from "@/features/appointments/hooks/useBookAppointment";
import { addDaysIso } from "@/features/appointments/lib/date";
import {
  getPhoneCallingCode,
  isValidSplitPhone,
  PHONE_COUNTRY_OPTIONS,
  sanitizeAreaDigits,
  sanitizeNumberDigits,
} from "@/features/appointments/lib/phone";
import {
  dayLong,
  dayParts,
  dayShortWithMonth,
  formatFee,
  placeOf,
} from "@/features/site/lib/format";
import type { SitePro, SiteSlot } from "@/features/site/types";
import {
  getAvailableSlotsDetail,
  getNextAvailableDate,
} from "@/repositories/availabilityRepository";
import { DEFAULT_PHONE_COUNTRY } from "@/lib/whatsapp";

type Mode = "virtual" | "presencial";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEP_NAMES = ["Modalidad", "Día y horario", "Tus datos", "Listo"];

const fits = (s: SiteSlot, m: Mode | null) =>
  !m || s.modality === m || s.modality === "ambas";

// Texto de un campo .ics: comas, punto y coma y barras se escapan (RFC 5545).
const icsText = (s: string) =>
  s.replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");

function calendarDates(date: string, time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const start = h * 60 + m;
  const end = start + minutes;
  const ymd = date.replace(/-/g, "");
  const hm = (t: number) =>
    `${String(Math.floor(t / 60)).padStart(2, "0")}${String(t % 60).padStart(2, "0")}00`;
  return [`${ymd}T${hm(start)}`, `${ymd}T${hm(end)}`];
}

export function BookingFlow({
  pro,
  initialSlots,
  slotsFailed = false,
  days,
  durationMinutes,
  whatsappHref,
  preset,
}: {
  pro: SitePro;
  initialSlots: SiteSlot[];
  /** La consulta de horarios falló: no se puede decir que no tiene turnos. */
  slotsFailed?: boolean;
  days: string[];
  durationMinutes: number;
  whatsappHref: string | null;
  preset: { date?: string; time?: string; mode?: Mode };
}) {
  const router = useRouter();
  const both =
    pro.modality.includes("virtual") && pro.modality.includes("presencial");
  const onlyMode: Mode | null = both
    ? null
    : pro.modality.includes("presencial")
      ? "presencial"
      : "virtual";

  // Horarios conocidos: los de las próximas dos semanas (vienen del servidor) más los de
  // cualquier otra fecha que la persona consulte.
  const [slots, setSlots] = useState<SiteSlot[]>(initialSlots);
  // El horario que llega de la portada puede ser de un día después de las dos semanas visibles
  // (el próximo turno de quien no tiene antes): ese día se suma a la tira.
  const [extraDay, setExtraDay] = useState<string | null>(
    preset.date && !days.includes(preset.date) ? preset.date : null,
  );
  const [mode, setMode] = useState<Mode | null>(
    onlyMode ?? preset.mode ?? null,
  );
  const [day, setDay] = useState<string | null>(preset.date ?? null);
  const [time, setTime] = useState<string | null>(null);
  const [step, setStep] = useState(mode ? 1 : 0);
  const [lookup, setLookup] = useState<{
    status: "idle" | "loading" | "none";
    message?: string;
  }>({
    status: "idle",
  });
  const [otherDate, setOtherDate] = useState("");

  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    country: DEFAULT_PHONE_COUNTRY,
    area: "",
    number: "",
  });
  const [consent, setConsent] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const submitting = useRef(false);
  const { book, error, isLoading, confirmedId } = useBookAppointment();
  const wrapRef = useRef<HTMLDivElement>(null);
  const captchaRef = useRef<TurnstileWidgetHandle>(null);

  // Llegó desde un horario de la portada (?fecha=&hora=): si sigue libre, queda elegido. Si la
  // modalidad ya está definida va directo a los datos; si no (horario "virtual o presencial" de
  // alguien que atiende de las dos formas), primero tiene que elegirla.
  useEffect(() => {
    if (!preset.date || !preset.time) return;
    const known = initialSlots.find(
      (s) => s.date === preset.date && s.time === preset.time,
    );
    if (known && fits(known, mode)) {
      setTime(preset.time);
      setStep(mode ? 2 : 0);
    }
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const available = useMemo(
    () => slots.filter((s) => fits(s, mode)),
    [slots, mode],
  );
  const stripDays = useMemo(
    () => (extraDay && !days.includes(extraDay) ? [...days, extraDay] : days),
    [days, extraDay],
  );
  const counts = stripDays.map(
    (d) => available.filter((s) => s.date === d).length,
  );
  const shownDay =
    day && available.some((s) => s.date === day)
      ? day
      : (stripDays[counts.findIndex((c) => c > 0)] ?? null);
  const daySlots = available.filter((s) => s.date === shownDay);
  const otherModeCount =
    both && mode ? slots.filter((s) => !fits(s, mode)).length : 0;
  // Primer horario libre de esa modalidad: "Próximo turno: mañana 10:00" dice más que la
  // cantidad (que con agendas grandes daba "156 turnos" y parecía que nadie la elegía).
  const nextFor = (m: Mode) =>
    slots
      .filter((s) => fits(s, m))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const nextLabel = (s: SiteSlot) =>
    s.date === days[0]
      ? `hoy ${s.time}`
      : s.date === addDaysIso(days[0], 1)
        ? `mañana ${s.time}`
        : `${dayShortWithMonth(s.date).toLowerCase()} · ${s.time}`;

  async function loadDate(date: string) {
    setLookup({ status: "loading" });
    try {
      const found = await getAvailableSlotsDetail(pro.id, date);
      setSlots((prev) => [
        ...prev.filter((s) => s.date !== date),
        ...found.map((f) => ({ date, time: f.time, modality: f.modality })),
      ]);
      setExtraDay(date);
      setDay(date);
      const usable = found.filter((f) => fits({ date, ...f }, mode));
      setLookup(
        usable.length
          ? { status: "idle" }
          : {
              status: "none",
              message: `No hay horarios libres el ${dayLong(date)}.`,
            },
      );
    } catch {
      setLookup({
        status: "none",
        message: "No pudimos consultar esa fecha. Probá de nuevo.",
      });
    }
  }

  // Busca la primera fecha después de las dos semanas visibles con horarios de la modalidad
  // elegida. get_next_available_date no conoce la modalidad: si la fecha que devuelve no tiene
  // horarios de esa modalidad, sigue buscando desde el día siguiente (hasta 12 intentos).
  async function findNext() {
    setLookup({ status: "loading" });
    try {
      let from = addDaysIso(
        extraDay && extraDay > days[days.length - 1]
          ? extraDay
          : days[days.length - 1],
        1,
      );
      for (let i = 0; i < 12; i++) {
        const next = await getNextAvailableDate(pro.id, from);
        if (!next) break;
        const found = await getAvailableSlotsDetail(pro.id, next);
        if (found.some((f) => fits({ date: next, ...f }, mode))) {
          await loadDate(next);
          return;
        }
        from = addDaysIso(next, 1);
      }
      setLookup({
        status: "none",
        message: `${pro.name} no tiene horarios libres${mode ? ` ${mode === "virtual" ? "virtuales" : "presenciales"}` : ""} en los próximos meses.`,
      });
    } catch {
      setLookup({
        status: "none",
        message: "No pudimos buscar la próxima fecha. Probá de nuevo.",
      });
    }
  }

  const modeText = (m: Mode | null) =>
    m === "virtual"
      ? "Virtual · por videollamada"
      : m === "presencial"
        ? `Presencial${placeOf(pro) ? ` · ${placeOf(pro)}` : ""}`
        : "Virtual o presencial";

  const phoneOk = isValidSplitPhone(values.area, values.number, values.country);
  const complete =
    values.firstName.trim() &&
    values.lastName.trim() &&
    EMAIL_PATTERN.test(values.email) &&
    phoneOk &&
    consent &&
    (!isTurnstileEnabled || captcha);

  async function confirm() {
    if (submitting.current || isLoading || !shownDay || !time) return;
    if (!EMAIL_PATTERN.test(values.email))
      return setFieldError("Ingresá un email válido.");
    if (!phoneOk)
      return setFieldError(
        "Ingresá un WhatsApp válido para el país seleccionado.",
      );
    setFieldError(null);
    submitting.current = true;
    try {
      const id = await book(
        {
          professionalId: pro.id,
          date: shownDay,
          startTime: time,
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          whatsapp: `${values.area}${values.number}`,
          whatsappCountry: values.country,
          modality: both ? mode : null,
        },
        captcha,
      );
      if (id) {
        setStep(3);
        wrapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        // El captcha sirve para un solo intento: se renueva para el próximo.
        captchaRef.current?.reset();
        setCaptcha(null);
        // El horario pudo ocuparse mientras tanto: se vuelve a pedir la lista del día y la persona
        // elige de nuevo (sin cambiarle el día por su cuenta).
        const bookedDay = shownDay;
        setDay(bookedDay);
        setTime(null);
        setStep(1);
        const fresh = await getAvailableSlotsDetail(pro.id, bookedDay).catch(
          () => null,
        );
        if (fresh) {
          setSlots((prev) => [
            ...prev.filter((s) => s.date !== bookedDay),
            ...fresh.map((f) => ({
              date: bookedDay,
              time: f.time,
              modality: f.modality,
            })),
          ]);
        }
      }
    } finally {
      submitting.current = false;
    }
  }

  const summary = shownDay && time && (
    <div className="bk-sum">
      <div>
        <Icon name="i-cal" />
        <b>
          {dayLong(shownDay)} · {time} hs
        </b>
      </div>
      <div>
        <Icon name={mode === "presencial" ? "i-pin" : "i-video"} />
        {modeText(mode)}
      </div>
      <div>
        <Icon name="i-user" />
        {pro.name}
        {pro.fee != null ? ` · ${formatFee(pro.fee)}` : ""}
      </div>
    </div>
  );

  let body: React.ReactNode;
  if (step === 0) {
    body = (
      <>
        <h5>¿Cómo querés la sesión?</h5>
        <div className="bk-opts">
          {(["virtual", "presencial"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`bk-opt ${m === "virtual" ? "v" : "p"}`}
              onClick={() => {
                // Si ya venía con un horario elegido que admite esta modalidad, lo conserva.
                const keep =
                  time &&
                  day &&
                  slots.some(
                    (s) => s.date === day && s.time === time && fits(s, m),
                  );
                setMode(m);
                if (keep) {
                  setStep(2);
                } else {
                  setTime(null);
                  setStep(1);
                }
              }}
            >
              <Icon name={m === "virtual" ? "i-video" : "i-pin"} />
              <b>{m === "virtual" ? "Virtual" : "Presencial"}</b>
              <small>
                {m === "virtual"
                  ? `Por videollamada. Coordinás el link con ${pro.gender === "hombre" ? "el" : "la"} profesional.`
                  : `En su consultorio${placeOf(pro) ? ` de ${placeOf(pro)}` : ""}.`}
              </small>
              <small>
                <b
                  style={{
                    fontSize: 12.5,
                    color: m === "virtual" ? "var(--sage)" : "var(--navy)",
                  }}
                >
                  {nextFor(m)
                    ? `Próximo turno: ${nextLabel(nextFor(m)!)}`
                    : "Sin turnos en las próximas dos semanas"}
                </b>
              </small>
            </button>
          ))}
        </div>
      </>
    );
  } else if (step === 1) {
    body = (
      <>
        <h5>Elegí día y horario</h5>
        {error && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}
        <div
          style={{
            fontSize: 14,
            color: "var(--muted)",
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          {mode && (
            <span
              className={`ns ${modeClass(mode)}`}
              style={{ cursor: "default" }}
            >
              <ModeIcon modality={mode} />
              {mode === "virtual" ? "Virtual" : "Presencial"}
            </span>
          )}
          {both && (
            <button className="link" type="button" onClick={() => setStep(0)}>
              Cambiar modalidad
            </button>
          )}
        </div>
        {available.length > 0 ? (
          <>
            <div
              className="days"
              style={{
                margin: 0,
                gridTemplateColumns: `repeat(${stripDays.length},minmax(64px,1fr))`,
              }}
            >
              {stripDays.map((d, i) => {
                const { dow, day: n } = dayParts(d);
                return (
                  <button
                    key={d}
                    type="button"
                    className={`day${d === shownDay ? " on" : ""}`}
                    disabled={!counts[i]}
                    onClick={() => {
                      setDay(d);
                      setTime(null);
                    }}
                  >
                    <small>{dow}</small>
                    <b>{n}</b>
                    <i>{counts[i] ? `${counts[i]} ${counts[i] === 1 ? "libre" : "libres"}` : "—"}</i>
                  </button>
                );
              })}
            </div>
            <div className="bk-slots">
              {daySlots.map((s) => (
                <button
                  key={s.time}
                  type="button"
                  className={`ns ${modeClass(mode ?? s.modality)}${time === s.time ? " on" : ""}`}
                  onClick={() => {
                    setDay(s.date);
                    setTime(s.time);
                    setStep(2);
                  }}
                >
                  <ModeIcon modality={mode ?? s.modality} />
                  {s.time} hs
                </button>
              ))}
            </div>
          </>
        ) : (
          <p style={{ fontSize: 14.5, color: "var(--muted)" }}>
            {slotsFailed && slots.length === 0 ? (
              "No pudimos cargar los horarios. Recargá la página o buscá una fecha acá abajo."
            ) : (
              <>
                {pro.name} no tiene turnos{" "}
                {mode === "virtual"
                  ? "virtuales"
                  : mode === "presencial"
                    ? "presenciales"
                    : ""}{" "}
                libres en las próximas dos semanas.
              </>
            )}
          </p>
        )}
        {otherModeCount > 0 && mode && (
          <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
            ¿Preferís {mode === "virtual" ? "presencial" : "virtual"}? Tiene{" "}
            <button
              className="link"
              type="button"
              onClick={() => {
                setMode(mode === "virtual" ? "presencial" : "virtual");
                setTime(null);
              }}
            >
              {otherModeCount} turnos{" "}
              {mode === "virtual" ? "presenciales" : "virtuales"}
            </button>
            .
          </p>
        )}
        <div className="bk-more">
          <span>¿Buscás otra fecha?</span>
          <input
            type="date"
            aria-label="Elegir otra fecha"
            min={days[0]}
            value={otherDate}
            onChange={(e) => setOtherDate(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!otherDate || lookup.status === "loading"}
            onClick={() => otherDate && loadDate(otherDate)}
          >
            Ver horarios
          </button>
          <button
            type="button"
            className="link"
            disabled={lookup.status === "loading"}
            onClick={findNext}
          >
            Ver próxima fecha disponible
          </button>
        </div>
        {lookup.status === "loading" && (
          <p className="bk-note">Buscando horarios…</p>
        )}
        {lookup.status === "none" && (
          <p className="bk-note" role="status">
            {lookup.message}
            {whatsappHref && (
              <>
                {" "}
                <a
                  className="link"
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                >
                  Escribile por WhatsApp
                </a>
              </>
            )}
          </p>
        )}
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <h5>Tus datos</h5>
        {summary}
        <div style={{ textAlign: "right", marginTop: -8 }}>
          <button className="link" type="button" onClick={() => setStep(1)}>
            Cambiar horario
          </button>
        </div>
        <form
          className="bk-form"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <label>
            Nombre
            <input
              required
              autoComplete="given-name"
              maxLength={80}
              value={values.firstName}
              onChange={(e) =>
                setValues({ ...values, firstName: e.target.value })
              }
            />
          </label>
          <label>
            Apellido
            <input
              required
              autoComplete="family-name"
              maxLength={80}
              value={values.lastName}
              onChange={(e) =>
                setValues({ ...values, lastName: e.target.value })
              }
            />
          </label>
          <label className="full">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              maxLength={254}
              placeholder="Ej: juan.perez@gmail.com"
              value={values.email}
              onChange={(e) => setValues({ ...values, email: e.target.value })}
            />
          </label>
          <div className="full bk-phone">
            <span className="bk-label">WhatsApp</span>
            <div className="bk-phone-row">
              <select
                aria-label="País"
                value={values.country}
                onChange={(e) =>
                  setValues({ ...values, country: e.target.value })
                }
              >
                {PHONE_COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code} suppressHydrationWarning>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                required
                inputMode="numeric"
                autoComplete="off"
                maxLength={5}
                placeholder="Área"
                aria-label="Código de área, sin el 0"
                value={values.area}
                onChange={(e) =>
                  setValues({
                    ...values,
                    area: sanitizeAreaDigits(e.target.value),
                  })
                }
              />
              <input
                required
                inputMode="numeric"
                autoComplete="tel-local"
                placeholder="Número"
                aria-label="Número"
                value={values.number}
                onChange={(e) =>
                  setValues({
                    ...values,
                    number: sanitizeNumberDigits(e.target.value),
                  })
                }
              />
            </div>
            <small>
              Código de área sin el 0 (ej: 341) y número sin el 15.
              {values.area && values.number
                ? ` Queda: +${getPhoneCallingCode(values.country)} ${values.area} ${values.number}`
                : ""}
            </small>
          </div>
          <label className="full consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              Acepto que SALUS guarde estos datos para gestionar mi turno y los
              comparta solo con {pro.name}.{" "}
              <a
                href="/terminos-salus.pdf"
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--sage)", fontWeight: 700 }}
              >
                Términos y condiciones
              </a>
            </span>
          </label>
          <div className="full">
            <TurnstileWidget ref={captchaRef} onToken={setCaptcha} />
          </div>
          {(fieldError || error) && (
            <p className="full bk-error" role="alert">
              {fieldError || error}
            </p>
          )}
          <div className="full">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={!complete || isLoading}
              aria-busy={isLoading}
            >
              <Icon name="i-cal" />
              {isLoading ? "Reservando…" : "Confirmar reserva"}
            </button>
          </div>
        </form>
      </>
    );
  } else {
    const [a, b] = calendarDates(shownDay!, time!, durationMinutes);
    const details = `${modeText(mode)} · Reservado en SALUS`;
    const gcal =
      "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
      encodeURIComponent(`Sesión con ${pro.name}`) +
      `&dates=${a}/${b}&ctz=America/Argentina/Buenos_Aires&details=` +
      encodeURIComponent(details);
    const downloadIcs = () => {
      const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//SALUS//Turnos//ES",
        "BEGIN:VEVENT",
        `UID:${confirmedId ?? Date.now()}@salusprofesionales.com.ar`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
        `DTSTART;TZID=America/Argentina/Buenos_Aires:${a}`,
        `DTEND;TZID=America/Argentina/Buenos_Aires:${b}`,
        `SUMMARY:${icsText(`Sesión con ${pro.name}`)}`,
        `DESCRIPTION:${icsText(details)}`,
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");
      const url = URL.createObjectURL(
        new Blob([ics], { type: "text/calendar" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "turno-salus.ics";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    body = (
      <div className="bk-ok" role="status" aria-live="polite">
        <span className="big">
          <Icon name="i-check" />
        </span>
        <h5 style={{ fontSize: 21 }}>¡Listo, tu turno quedó reservado!</h5>
        {summary}
        <p style={{ fontSize: 14.5, color: "var(--muted)" }}>
          Te mandamos la confirmación a tu mail. El día anterior te llega un
          recordatorio.
        </p>
        <div className="bk-act">
          <a
            className="btn btn-sage"
            href={gcal}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="i-cal" />
            Agregar a Google Calendar
          </a>
          <button className="btn btn-ghost" type="button" onClick={downloadIcs}>
            Otro calendario (.ics)
          </button>
        </div>
        <div className="bk-act">
          <Link
            className="btn btn-primary"
            href="/"
            onClick={() => router.refresh()}
          >
            Volver al inicio
          </Link>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--muted)" }}>
          Esta pantalla no se cierra sola: tomate el tiempo que necesites.
        </p>
      </div>
    );
  }

  return (
    <div id="reservar" ref={wrapRef}>
      <h4>Reservar turno</h4>
      <div className="bk">
        <div className="bk-steps">
          {STEP_NAMES.map((n, k) =>
            k === 0 && !both ? null : (
              <span
                key={n}
                className={k === step ? "on" : k < step ? "ok" : ""}
              >
                {k < step ? "✓ " : ""}
                {n}
              </span>
            ),
          )}
        </div>
        {body}
      </div>
    </div>
  );
}
