"use client";

import { useState } from "react";

export interface Bar {
  label: string;
  value: number;
  /** Proyección (barra punteada), por ejemplo el mes en curso. */
  projection?: number;
  /** Barra marcada en rojo (por ejemplo, sin reservas). */
  bad?: boolean;
  tip?: string;
}

// Gráfico de barras de una serie, como el de la maqueta: ejes suaves, valores arriba si hay
// pocas barras y un globo con el detalle al pasar el mouse o tocar una barra.
export function BarChart({
  data,
  height = 220,
  showValues = false,
  showLabels = true,
  label,
  format = (v: number) => v.toLocaleString("es-AR"),
}: {
  data: Bar[];
  height?: number;
  showValues?: boolean;
  showLabels?: boolean;
  label: string;
  format?: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pl = 40;
  const pr = 8;
  const pt = 22;
  const pb = showLabels ? 26 : 10;
  const iw = W - pl - pr;
  const ih = H - pt - pb;
  const top = Math.max(1, ...data.map((d) => Math.max(d.value, d.projection ?? 0)));
  const max = top * 1.12;
  const n = Math.max(1, data.length);
  const gap = n > 40 ? (iw / n) * 0.3 : Math.max(6, (iw / n) * 0.28);
  const bw = (iw - gap * (n - 1)) / n;
  const y = (v: number) => pt + ih - (v / max) * ih;
  const x = (k: number) => pl + k * (bw + gap);
  const r = Math.min(4, bw / 2);
  const barPath = (x0: number, v: number) => {
    const y0 = y(v);
    const h = pt + ih - y0;
    if (h <= 0) return "";
    const rr = Math.min(r, h);
    return `M${x0},${pt + ih}V${y0 + rr}Q${x0},${y0} ${x0 + rr},${y0}H${x0 + bw - rr}Q${x0 + bw},${y0} ${x0 + bw},${y0 + rr}V${pt + ih}Z`;
  };
  // Si todos los valores son enteros (por ejemplo, cantidad de reservas), el eje también.
  const integers = data.every((d) => Number.isInteger(d.value) && Number.isInteger(d.projection ?? 0));
  // Sin repetidos: con valores enteros chicos (máximo 1) la mitad y el tope redondean igual.
  const ticks = [
    ...new Set([0, 0.5, 1].map((t) => (t === 0 ? 0 : integers ? Math.round(top * t) : Math.round(top * t * 10) / 10))),
  ];
  const active = hover != null ? data[hover] : null;

  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="#E9E4DA" strokeWidth={1} />
            <text x={pl - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#7A8591">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, k) => {
          const x0 = x(k);
          const color = d.bad ? "#B4534A" : "#4D8172";
          return (
            <g key={k}>
              {d.projection ? (
                <path
                  d={barPath(x0, d.projection)}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              ) : null}
              {d.value > 0 ? (
                <path d={barPath(x0, d.value)} fill={color} opacity={hover == null || hover === k ? 1 : 0.75} />
              ) : !d.projection ? (
                <circle
                  cx={x0 + bw / 2}
                  cy={pt + ih - 4}
                  r={Math.max(1.5, Math.min(4, bw / 2 + 0.5))}
                  fill={d.bad ? "#B4534A" : "#C9C2B6"}
                />
              ) : null}
              {showLabels && n <= 12 && (
                <text x={x0 + bw / 2} y={H - 8} textAnchor="middle" fontSize={12} fill="#5B6875">
                  {d.label}
                </text>
              )}
              {showValues && d.value > 0 && (
                <text
                  x={x0 + bw / 2}
                  y={y(d.value) - 6}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill="#1B2F48"
                >
                  {format(d.value)}
                </text>
              )}
              <rect
                x={x0 - gap / 2}
                y={pt}
                width={bw + gap}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setHover(k)}
                onClick={() => setHover(k)}
              />
            </g>
          );
        })}
        <line x1={pl} x2={W - pr} y1={pt + ih} y2={pt + ih} stroke="#CFC8BC" strokeWidth={1} />
      </svg>
      {active && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl bg-[#1B2F48] px-3 py-1.5 text-xs text-white shadow-lg"
          style={{
            left: `${((x(hover!) + bw / 2) / W) * 100}%`,
            top: `${(y(Math.max(active.value, active.projection ?? 0)) / H) * 100}%`,
          }}
        >
          {active.tip ?? `${active.label}: ${format(active.value)}`}
        </div>
      )}
    </div>
  );
}

/** Tarjeta de número grande (KPI) del panel. */
export function Kpi({
  title,
  value,
  note,
  trend,
}: {
  title: string;
  value: string;
  note?: string;
  trend?: { text: string; good: boolean } | null;
}) {
  return (
    <div className="rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)]">
      <small className="block text-[13px] text-muted-foreground">{title}</small>
      <b className="mt-1 block text-[34px] font-bold leading-tight text-primary">{value}</b>
      <span className="text-[13px] text-muted-foreground">
        {trend && (
          <span className={`font-bold ${trend.good ? "text-[#2f7d5b]" : "text-[#B4534A]"}`}>
            {trend.text}{" "}
          </span>
        )}
        {note}
      </span>
    </div>
  );
}

/** Caja blanca con título del panel. */
export function Box({
  title,
  caption,
  children,
  className = "",
}: {
  title: string;
  caption?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(27,47,72,.04),0_8px_28px_-10px_rgba(27,47,72,.16)] ${className}`}
    >
      <h2 className="text-[17px] font-bold text-primary">{title}</h2>
      {caption && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{caption}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Insight({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 rounded-2xl bg-[#EEF4F1] p-3.5 text-[14px] leading-relaxed text-[#2f5f52]">
      {children}
    </div>
  );
}
