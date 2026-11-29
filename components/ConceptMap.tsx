"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export type CMNode = { id: string; label: string; group?: number };
export type CMLink = { source: string; target: string; label: string };

const GROUP_COLORS = ["#1f3d33", "#6a845f", "#a9762f", "#3b5c78", "#7a3b36", "#8a7a4a"];

/** Tiny force-directed layout (no external deps), computed once then draggable. */
function layout(nodes: CMNode[], links: CMLink[], w: number, h: number) {
  const pos = new Map<string, { x: number; y: number; vx: number; vy: number }>();
  nodes.forEach((n, i) => {
    const a = (i / Math.max(1, nodes.length)) * Math.PI * 2;
    pos.set(n.id, { x: w / 2 + Math.cos(a) * w * 0.3, y: h / 2 + Math.sin(a) * h * 0.3, vx: 0, vy: 0 });
  });
  const ids = nodes.map((n) => n.id);
  const size = nodes.map((n) => n.label.length * 7.2 + 26);
  for (let it = 0; it < 320; it++) {
    const alpha = 1 - it / 320;
    for (let i = 0; i < ids.length; i++)
      for (let k = i + 1; k < ids.length; k++) {
        const a = pos.get(ids[i])!;
        const b = pos.get(ids[k])!;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        const d2 = Math.max(80, dx * dx + dy * dy);
        const f = ((w * h) / 22 / d2) * alpha;
        const d = Math.sqrt(d2);
        dx /= d;
        dy /= d;
        a.vx += dx * f;
        a.vy += dy * f;
        b.vx -= dx * f;
        b.vy -= dy * f;
      }
    for (const l of links) {
      const a = pos.get(l.source);
      const b = pos.get(l.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - Math.min(230, w / 4)) * 0.02 * alpha;
      a.vx += (dx / d) * f;
      a.vy += (dy / d) * f;
      b.vx -= (dx / d) * f;
      b.vy -= (dy / d) * f;
    }
    for (const p of pos.values()) {
      p.vx += (w / 2 - p.x) * 0.0025 * alpha;
      p.vy += (h / 2 - p.y) * 0.0025 * alpha;
      p.x = Math.max(70, Math.min(w - 70, p.x + p.vx));
      p.y = Math.max(30, Math.min(h - 30, p.y + p.vy));
      p.vx *= 0.6;
      p.vy *= 0.6;
    }
    // separate overlapping label boxes
    for (let i = 0; i < ids.length; i++)
      for (let k = i + 1; k < ids.length; k++) {
        const a = pos.get(ids[i])!;
        const b = pos.get(ids[k])!;
        const ox = (size[i] + size[k]) / 2 + 14 - Math.abs(a.x - b.x);
        const oy = 46 - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          if (ox / size[i] < oy / 46) {
            const s2 = (a.x < b.x ? -1 : 1) * ox * 0.5;
            a.x += s2;
            b.x -= s2;
          } else {
            const s2 = (a.y < b.y ? -1 : 1) * oy * 0.5;
            a.y += s2;
            b.y -= s2;
          }
        }
      }
  }
  const out: Record<string, { x: number; y: number }> = {};
  for (const [k, v] of pos) out[k] = { x: v.x, y: v.y };
  return out;
}

export function ConceptMap({
  nodes,
  links,
  height = 520,
  selected,
  onNodeClick,
}: {
  nodes: CMNode[];
  links: CMLink[];
  height?: number;
  selected?: string | null;
  onNodeClick?: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const key = nodes.map((n) => n.id).join("|") + "#" + links.length + "#" + Math.round(w / 100);
  const initial = useMemo(() => layout(nodes, links, w, height), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pos, setPos] = useState(initial);
  useEffect(() => setPos((p) => ({ ...initial, ...Object.fromEntries(Object.entries(p).filter(([k]) => initial[k])) })), [initial]);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !box.current) return;
    const r = box.current.getBoundingClientRect();
    drag.current.moved = true;
    setPos((p) => ({ ...p, [drag.current!.id]: { x: Math.max(60, Math.min(w - 60, e.clientX - r.left)), y: Math.max(24, Math.min(height - 24, e.clientY - r.top)) } }));
  };

  return (
    <div ref={box} className="relative w-full touch-none select-none" style={{ height }} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}>
      <svg width={w} height={height} className="absolute inset-0">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#6f736b" />
          </marker>
        </defs>
        {links.map((l, i) => {
          const a = pos[l.source];
          const b = pos[l.target];
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          // shorten the line so the arrow sits outside the label pill
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const ex = b.x - (dx / d) * 34;
          const ey = b.y - (dy / d) * 20;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={ex} y2={ey} stroke="#cfc9bc" strokeWidth={1.5} markerEnd="url(#arrow)" />
              {l.label && (
                <g transform={`translate(${mx},${my})`}>
                  <rect x={-(l.label.length * 3.2 + 8)} y={-9} width={l.label.length * 6.4 + 16} height={18} rx={9} fill="#ffffff" stroke="#e2ddd3" />
                  <text textAnchor="middle" dy="4" fontSize="10.5" fill="#5e625c">
                    {l.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => {
        const p = pos[n.id];
        if (!p) return null;
        const c = GROUP_COLORS[(n.group ?? 0) % GROUP_COLORS.length];
        return (
          <div
            key={n.id}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              drag.current = { id: n.id, moved: false };
            }}
            onPointerUp={() => {
              if (drag.current && !drag.current.moved) onNodeClick?.(n.id);
              drag.current = null;
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab whitespace-nowrap rounded-lg border px-3 py-1.5 text-[13px] font-medium shadow-card active:cursor-grabbing"
            style={{
              left: p.x,
              top: p.y,
              background: selected === n.id ? c : "#f3f0ea",
              color: selected === n.id ? "#ffffff" : "#191a18",
              borderColor: c + (selected === n.id ? "" : "80"),
            }}
          >
            {n.label}
          </div>
        );
      })}
    </div>
  );
}
