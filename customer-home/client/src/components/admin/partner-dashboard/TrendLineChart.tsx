import React, { useEffect, useRef, useState } from "react";

export interface ChartSeries {
  key: string;
  name: string;
  color: string;
  values: number[];
  prev: number[] | null;
}

interface Props {
  labels: string[];
  series: ChartSeries[];
  bars: boolean;
  ariaLabel: string;
  prevLabel: string;
  format: (n: number) => string;
}

const H = 280;
const PAD = { l: 40, r: 12, t: 12, b: 28 };

export function niceStep(maxV: number): number {
  const raw = Math.max(1, maxV) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = [1, 2, 5, 10].find((c) => c * pow >= raw) ?? 10;
  return Math.max(1, m * pow);
}

export function TrendLineChart({ labels, series, bars, ariaLabel, prevLabel, format }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const cw = entries[0]?.contentRect.width;
      if (cw) setW(Math.max(280, Math.round(cw)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = labels.length;
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const maxV = Math.max(0, ...series.flatMap((s) => [...s.values, ...(s.prev ?? [])]));
  const step = niceStep(maxV);
  const top = Math.max(step, Math.ceil(maxV / step) * step);
  const y = (v: number) => PAD.t + plotH - (v / top) * plotH;
  const slot = plotW / Math.max(1, n);
  const x = (i: number) => (bars || n === 1 ? PAD.l + slot * (i + 0.5) : PAD.l + (i * plotW) / (n - 1));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 48))));
  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const barW = (slot * 0.7) / Math.max(1, series.length);
  const base = PAD.t + plotH;

  return (
    <div className="ptrend-chart" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${w} ${H}`} width="100%" height={H} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="ptrend-grid" x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} />
            <text className="ptrend-axis" x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text>
          </g>
        ))}
        {labels.map((l, i) =>
          (n - 1 - i) % every === 0 ? (
            <text key={`x${i}`} className="ptrend-axis" x={x(i)} y={H - 8} textAnchor="middle">{l}</text>
          ) : null,
        )}
        {bars
          ? series.map((s, si) =>
              s.values.map((v, i) => (
                <rect key={`${s.key}${i}`} x={PAD.l + slot * i + slot * 0.15 + barW * si} y={y(v)}
                  width={Math.max(1, barW - 2)} height={base - y(v)} fill={s.color} rx={2} />
              )),
            )
          : series.map((s) => (
              <g key={s.key}>
                {series.length === 1 && n > 1 ? (
                  <path d={`${line(s.values)} L${x(n - 1)},${base} L${x(0)},${base} Z`} fill={s.color} opacity={0.12} />
                ) : null}
                {s.prev ? (
                  <path d={line(s.prev)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="5 4" opacity={0.6} />
                ) : null}
                <path d={line(s.values)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                {n <= 31 ? s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 4 : 2.5} fill={s.color} />) : null}
              </g>
            ))}
        {hover !== null ? <line className="ptrend-guide" x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={base} /> : null}
        {labels.map((_, i) => (
          <rect key={`h${i}`} x={x(i) - slot / 2} y={PAD.t} width={slot} height={plotH} fill="transparent"
            onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null ? (
        <div className="ptrend-tip" style={{ left: Math.min(Math.max(x(hover), 90), w - 90) }}>
          <div className="ptrend-tip-label">{labels[hover]}</div>
          {series.map((s) => (
            <div key={s.key} className="ptrend-tip-row">
              <span className="ptrend-dot" style={{ background: s.color }} aria-hidden="true" />
              <span>{s.name}</span>
              <b>{format(s.values[hover] ?? 0)}</b>
              {s.prev ? <span className="ptrend-tip-prev">{`${prevLabel} ${format(s.prev[hover] ?? 0)}`}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
