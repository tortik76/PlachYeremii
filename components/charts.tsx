"use client";
import { useState } from "react";

// Restrained pair for the paper surface: deep green + ochre.
export const SERIES = ["#1f3d33", "#a9762f"];

function Tooltip({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface-3 px-2.5 py-1.5 text-[11.5px] text-fg shadow-pop" style={{ left: x, top: y - 8 }}>
      {children}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-[11.5px] text-muted">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Single-series vertical bars with a per-bar hover tooltip. */
export function Bars({ data, unit = "", height = 140, color = SERIES[0] }: { data: { label: string; value: number; hint?: string }[]; unit?: string; height?: number; color?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const n = data.length;
  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {data.map((d, i) => (
          <div key={i} className="relative flex h-full flex-1 cursor-default items-end justify-center" onMouseEnter={() => setHover(i)}>
            <div
              className="w-full max-w-[22px] rounded-t-[4px] transition-opacity"
              style={{ height: `${Math.max(d.value > 0 ? 3 : 0, (d.value / max) * 100)}%`, background: color, opacity: hover == null || hover === i ? 1 : 0.45 }}
            />
            {hover === i && (
              <Tooltip x={0} y={height - (d.value / max) * height}>
                <span className="font-medium">
                  {d.value}
                  {unit}
                </span>{" "}
                <span className="text-muted">· {d.hint ?? d.label}</span>
              </Tooltip>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[2px] border-t border-line-soft pt-1.5">
        {data.map((d, i) => (
          <div key={i} className="flex-1 text-center text-[10px] text-faint">
            {n <= 14 && (i % (n > 10 ? 2 : 1) === 0 || i === n - 1) ? d.label : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Single-series line (0–100) with crosshair tooltip; null values are gaps. */
export function Line({ data, height = 140, color = SERIES[0], unit = "%" }: { data: { label: string; value: number | null; hint?: string }[]; height?: number; color?: string; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const pad = 8;
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1);
  const y = (v: number) => pad + (1 - v / 100) * (height - pad * 2);
  const segs: string[] = [];
  let cur = "";
  data.forEach((d, i) => {
    if (d.value == null) {
      if (cur) segs.push(cur);
      cur = "";
    } else cur += `${cur ? "L" : "M"}${x(i)},${y(d.value)} `;
  });
  if (cur) segs.push(cur);
  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        {[25, 50, 75].map((g) => (
          <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="#e2ddd3" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {segs.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={height} stroke="#c9c3b6" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {data.map((d, i) =>
        d.value != null ? (
          <span
            key={i}
            className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface"
            style={{ left: `${(x(i) / W) * 100}%`, top: y(d.value), background: color, opacity: hover === i ? 1 : 0.85 }}
          />
        ) : null,
      )}
      {hover != null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface-3 px-2.5 py-1.5 text-[11.5px] shadow-pop"
          style={{ left: `${(x(hover) / W) * 100}%`, top: -6 }}
        >
          <span className="font-medium">{data[hover].value == null ? "no activity" : `${data[hover].value}${unit}`}</span> <span className="text-muted">· {data[hover].hint ?? data[hover].label}</span>
        </div>
      )}
      <div className="mt-2 flex justify-between border-t border-line-soft pt-1.5 text-[10px] text-faint">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

/** Two-series horizontal comparison (e.g. pre vs post, expected vs actual), direct-labelled. */
export function PairRows({ rows, labels, delta = true }: { rows: { label: string; a: number | null; b: number | null }[]; labels: [string, string]; delta?: boolean }) {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <Legend items={[{ label: labels[0], color: SERIES[0] }, { label: labels[1], color: SERIES[1] }]} />
      {rows.map((r) => (
        <div key={r.label} className="relative" onMouseEnter={() => setHover(r.label)} onMouseLeave={() => setHover(null)}>
          <div className="mb-1 flex justify-between text-[12px]">
            <span className="text-fg-soft">{r.label}</span>
            <span className="text-muted">
              {r.a == null ? "–" : `${r.a}%`} {delta ? "→" : "·"} <span className="text-fg">{r.b == null ? "–" : `${r.b}%`}</span>
              {delta && r.a != null && r.b != null && <span className={r.b >= r.a ? "text-good" : "text-bad"}> ({r.b >= r.a ? "+" : ""}{r.b - r.a})</span>}
            </span>
          </div>
          <div className="space-y-[2px]">
            {[r.a, r.b].map((v, k) => (
              <div key={k} className="h-2 overflow-hidden rounded-[4px] bg-surface-3">
                <div className="h-full rounded-[4px] transition-all duration-700" style={{ width: `${v ?? 0}%`, background: SERIES[k], opacity: hover && hover !== r.label ? 0.5 : 1 }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
