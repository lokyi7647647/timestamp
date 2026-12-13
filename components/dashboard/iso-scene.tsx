"use client";

import { useEffect, useId, useRef, useState } from "react";

export type Trend = "up" | "down" | null;

export type Metric = {
  label: string;
  value: number;
  /** The largest value in the library: the tallest block. */
  max: number;
  trend: Trend;
  suffix?: string;
};

/* --- Isometric projection ------------------------------------------------ */

const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;

/** Ground x runs right-down, ground y runs left-down, z runs up. */
function iso(x: number, y: number, z: number) {
  return { x: (x - y) * COS, y: (x + y) * SIN - z };
}

function poly(points: [number, number, number][]) {
  return points
    .map(([x, y, z]) => {
      const p = iso(x, y, z);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");
}

type Palette = { top: [string, string]; left: [string, string]; right: [string, string] };

const PALETTES: Record<string, Palette> = {
  teal: { top: ["#ffffff", "#cfe0ff"], left: ["#b9cfff", "#4a6fe0"], right: ["#eef3ff", "#8fb0ff"] },
  cream: { top: ["#ffffff", "#efe6ff"], left: ["#e6dcff", "#9b86f0"], right: ["#faf7ff", "#c9b9ff"] },
  peach: { top: ["#fff4f2", "#ffb3a8"], left: ["#ff9486", "#5a6fe6"], right: ["#ffe1dc", "#ff8273"] },
  mist: { top: ["#f7faff", "#dde8ff"], left: ["#c3d5ff", "#6a8ef0"], right: ["#f1f5ff", "#a9c2f7"] },
};

type Slot = { x: number; y: number; w: number; d: number; palette: keyof typeof PALETTES; stripes?: boolean };

/** Where each metric's block stands, back to front. Matches the reference's cluster. */
const SLOTS: Slot[] = [
  { x: 0, y: 0, w: 120, d: 120, palette: "teal" },
  { x: 190, y: -10, w: 95, d: 95, palette: "cream" },
  { x: -10, y: 170, w: 175, d: 175, palette: "peach" },
  { x: 200, y: 145, w: 95, d: 95, palette: "mist", stripes: true },
];

/** Flat slabs that fill the floor between the blocks. */
const SLABS: Slot[] = [
  { x: 135, y: 100, w: 50, d: 36, palette: "mist" },
  { x: 312, y: 40, w: 60, d: 60, palette: "mist" },
];

const MIN_H = 10;
const SLAB_H = 12;

/* --- Animation ----------------------------------------------------------- */

/** Eases a list of numbers toward new targets; grows from zero on first show. */
function useTween(targets: number[], ms = 900) {
  const key = targets.join(",");
  const [values, setValues] = useState(() => targets.map(() => 0));
  const current = useRef(values);

  useEffect(() => {
    const goal = key.split(",").map(Number);
    const from = goal.map((_, i) => current.current[i] ?? 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = reduce ? 1 : Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const next = goal.map((g, i) => from[i] + (g - from[i]) * e);
      current.current = next;
      setValues(next);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, ms]);

  return values;
}

/* --- Scene --------------------------------------------------------------- */

export function IsoScene({
  metrics,
  maxHeight = 220,
  className = "",
}: {
  /** Up to four; each gets one block. */
  metrics: Metric[];
  maxHeight?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const shown = metrics.slice(0, SLOTS.length);
  const heights = useTween(shown.map((m) => MIN_H + (maxHeight - MIN_H) * Math.min(1, m.value / Math.max(1, m.max))));
  const numbers = useTween(shown.map((m) => m.value));

  // Room for the tallest blocks, and for the labels left of the front block.
  const view = { x: -445, y: -maxHeight - 45, w: 750, h: maxHeight + 45 + 275 };

  const blocks = shown
    .map((m, i) => ({ slot: SLOTS[i], h: heights[i] ?? MIN_H, i }))
    .concat(SLABS.map((slot, i) => ({ slot, h: SLAB_H, i: -1 - i })))
    .sort((a, b) => a.slot.x + a.slot.w / 2 + a.slot.y + a.slot.d / 2 - (b.slot.x + b.slot.w / 2 + b.slot.y + b.slot.d / 2));

  return (
    <svg
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      className={`overflow-visible ${className}`}
      role="img"
      aria-label={shown.map((m) => `${m.label}: ${m.value}${m.suffix ?? ""}`).join(", ")}
    >
      <defs>
        {Object.entries(PALETTES).map(([name, p]) => (
          <g key={name}>
            <linearGradient id={`${uid}-${name}-top`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={p.top[0]} />
              <stop offset="1" stopColor={p.top[1]} />
            </linearGradient>
            <linearGradient id={`${uid}-${name}-left`} x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0" stopColor={p.left[0]} />
              <stop offset="1" stopColor={p.left[1]} />
            </linearGradient>
            <linearGradient id={`${uid}-${name}-right`} x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" stopColor={p.right[0]} />
              <stop offset="1" stopColor={p.right[1]} />
            </linearGradient>
          </g>
        ))}
        <filter id={`${uid}-shadow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      {blocks.map(({ slot, h, i }) => (
        <Block key={i} slot={slot} h={h} uid={uid} />
      ))}

      {shown.map((m, i) => (
        <Label key={m.label} metric={m} value={numbers[i] ?? 0} slot={SLOTS[i]} h={heights[i] ?? MIN_H} />
      ))}
    </svg>
  );
}

function Block({ slot, h, uid }: { slot: Slot; h: number; uid: string }) {
  const { x, y, w, d, palette } = slot;
  const x2 = x + w;
  const y2 = y + d;
  const p = 6; // the dark plate each block sits on

  return (
    <g>
      {/* Soft glow on the floor, toward the viewer. */}
      <polygon
        points={poly([
          [x + 10, y + 30, 0],
          [x2 + 26, y + 30, 0],
          [x2 + 26, y2 + 40, 0],
          [x + 10, y2 + 40, 0],
        ])}
        fill="#2a3f9f"
        opacity="0.35"
        filter={`url(#${uid}-shadow)`}
      />
      {/* Plate */}
      <polygon points={poly([[x - p, y2 + p, 0], [x2 + p, y2 + p, 0], [x2 + p, y2 + p, -5], [x - p, y2 + p, -5]])} fill="#4766d6" />
      <polygon points={poly([[x2 + p, y - p, 0], [x2 + p, y2 + p, 0], [x2 + p, y2 + p, -5], [x2 + p, y - p, -5]])} fill="#3a55bf" />
      <polygon points={poly([[x - p, y - p, 0], [x2 + p, y - p, 0], [x2 + p, y2 + p, 0], [x - p, y2 + p, 0]])} fill="#e3ebff" opacity="0.6" />

      {/* Faces */}
      <polygon points={poly([[x, y2, 0], [x2, y2, 0], [x2, y2, h], [x, y2, h]])} fill={`url(#${uid}-${palette}-left)`} />
      <polygon points={poly([[x2, y, 0], [x2, y2, 0], [x2, y2, h], [x2, y, h]])} fill={`url(#${uid}-${palette}-right)`} />
      {slot.stripes && <Stripes x={x2} y={y} d={d} h={h} />}
      <polygon points={poly([[x, y, h], [x2, y, h], [x2, y2, h], [x, y2, h]])} fill={`url(#${uid}-${palette}-top)`} />

      {/* Lit edges */}
      <polyline points={poly([[x, y2, h], [x2, y2, h], [x2, y, h]])} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
      <polyline points={poly([[x2, y2, 0], [x2, y2, h]])} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
    </g>
  );
}

/** The vent grille on one block, as in the reference. */
function Stripes({ x, y, d, h }: { x: number; y: number; d: number; h: number }) {
  if (h < 24) return null;
  const lines = [];
  for (let t = 0.32; t < 0.97; t += 0.05) {
    const a = iso(x, y + d * t, 6);
    const b = iso(x, y + d * t, h - 6);
    lines.push(<line key={t} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#34479a" strokeWidth="2.4" strokeOpacity="0.75" />);
  }
  return <g>{lines}</g>;
}

function Label({ metric, value, slot, h }: { metric: Metric; value: number; slot: Slot; h: number }) {
  // Beside the block's left corner, riding up as the block grows.
  const corner = iso(slot.x, slot.y + slot.d, h);
  const x = corner.x - 18;
  const y = corner.y + 6;
  const arrow = metric.trend === "up" ? "M0 14V0M-6 6l6-6 6 6" : "M0 0v14M-6 8l6 6 6-6";
  const arrowColor = metric.trend === "up" ? "#ffd0c9" : "#dfe9ff";

  return (
    <g className="select-none" style={{ filter: "drop-shadow(0 1px 8px rgb(30 45 120 / 0.45))" }}>
      {metric.trend && (
        <path
          d={arrow}
          transform={`translate(${x - 10} ${y - 78})`}
          fill="none"
          stroke={arrowColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <text x={x} y={y - 20} textAnchor="end" fill="#fff" fontSize="46" fontWeight="200" letterSpacing="-1">
        {Math.round(value)}
        {metric.suffix && (
          <tspan fontSize="24" dx="2" fillOpacity="0.75">
            {metric.suffix}
          </tspan>
        )}
      </text>
      <text x={x} y={y + 8} textAnchor="end" fill="#fff" fillOpacity="0.92" fontSize="19" fontWeight="300">
        {metric.label}
      </text>
    </g>
  );
}
