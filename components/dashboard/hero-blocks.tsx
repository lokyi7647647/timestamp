"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type Ref, type RefObject } from "react";
import type { Metric } from "@/components/dashboard/iso-scene";
import { BLOCK_SPRITES } from "@/components/dashboard/hero-blocks-sprites";

/*
 * The hero's blocks, rendered in Blender: three cubes in a row, one per
 * number. Each cube was rendered on its own at many heights, one image per
 * height, and shows the render for its own number: the larger the number,
 * the taller the cube.
 *
 * To grow, a cube is cut into four pieces of that render: its plinth, its two
 * sides and its top. The top slides down to the height being shown and the
 * sides are squashed along their own slant to meet it. The cuts are made in
 * the images themselves, so each piece is a plain picture, clipped to nothing
 * but a rectangle, that the browser only has to move: transforms alone, which
 * it runs off the main thread. Cutting a slanted shape out in the browser
 * instead would cost the GPU an extra pass for every piece on every frame. So
 * the growth stays smooth while the rest of the page is still loading.
 */

const { frame, frames, h0, hMax, scale: SCALE, pad: PAD, shape, cells: CUBES } = BLOCK_SPRITES;
const STEP = (hMax - h0) / (frames - 1);

/** Height of the cube for a zero, and for the largest of the numbers shown. */
const H_LOW = 0.35;
const H_TOP = 2.75;
/**
 * The cubes all start growing together, each taking longer the further it
 * grows: from MIN_GROW_MS for no growth up to GROW_MS for the one growing furthest.
 */
const GROW_MS = 1800;
const MIN_GROW_MS = 600;
/** Fast at first, then slows into place, without going past it (an ease-out cubic). */
const EASING = "cubic-bezier(0.33, 1, 0.68, 1)";

/** The cube's shape in the renders, in pixels of the full frame. */
const { slope: SLOPE, depth: DEPTH } = shape;
/** The sides were cut this far below the top face (which laps over them, so no seam shows). */
const CUT = 4;
const SKEW = (Math.atan(SLOPE) * 180) / Math.PI;

type Cell = (typeof CUBES)[number];
type Piece = "top" | "left" | "right" | "base";
type Moving = Exclude<Piece, "base">;
/** Drawn in this order: the top over the sides, and all over the base. */
const PIECES: Piece[] = ["base", "left", "right", "top"];
const MOVING: Moving[] = ["left", "right", "top"];
/** The order of the pieces' rects in the sprite data. */
const ORDER: Piece[] = ["top", "left", "right", "base"];

export type HeroBlocksHandle = {
  /** Settles once the cubes have grown (or stopped growing), so heavier work can wait until then. */
  grown(): Promise<void>;
};

/** `className` must position it (relative or absolute): everything inside is placed in it. */
export function HeroBlocks({ metrics, className = "relative", ref }: { metrics: Metric[]; className?: string; ref?: Ref<HeroBlocksHandle> }) {
  // Left to right, one cube each.
  const shown = metrics.slice(0, CUBES.length);
  const cells = CUBES.slice(0, shown.length);
  // Heights compare the numbers shown, so a larger number always stands taller.
  const largest = Math.max(1, ...shown.map((m) => m.value));
  const targets = shown.map((m) => {
    const h = H_LOW + (H_TOP - H_LOW) * Math.min(1, Math.max(0, m.value) / largest);
    return h0 + Math.round((h - h0) / STEP) * STEP; // land on a rendered frame
  });
  const root = useRef<HTMLDivElement>(null);
  const runs = useGrowth(root, targets, shown.map((m) => m.value));
  useImperativeHandle(
    ref,
    () => ({
      grown: () => Promise.allSettled(runs.current.flatMap((run) => run.animations.map((a) => a.finished))).then(() => undefined),
    }),
    [runs],
  );

  return (
    <div
      ref={root}
      role="img"
      aria-label={shown.map((m) => `${m.label}: ${m.value}${m.suffix ?? ""}`).join(", ")}
      className={`@container pointer-events-none select-none ${className}`}
      style={{ aspectRatio: `${frame[0]} / ${frame[1]}` }}
    >
      {cells.map((cell, i) => (
        <Cube key={cell.name} cell={cell} index={i} target={targets[i]} />
      ))}
      {cells.map((cell, i) => (
        <Label key={cell.name} cell={cell} index={i} metric={shown[i]} target={targets[i]} />
      ))}
    </div>
  );
}

/** How far a cube of this height rises above its base, in pixels of the frame. */
function rise(cell: Cell, height: number) {
  return -cell.anchor[2] * height;
}

/**
 * One piece of the cube, rendered at `target`, as it stands when the cube is
 * `height` tall: first moved from where the image holds it to its place in the
 * cube, then, for the top, moved with the cube's top face, or, for a side,
 * squashed toward its bottom edge, which stays put on the plinth.
 */
function transform(cell: Cell, piece: Piece, height: number, target: number) {
  const { size } = packed(cell, target);
  const [dx, dy] = offset(cell, target, piece);
  const place = `translate(${pct(dx / size[0])}, ${pct(dy / size[1])})`;
  if (piece === "base") return place;
  const r = rise(cell, height);
  const full = rise(cell, target);
  if (piece === "top") return `${place} translateY(${pct(((full - r) * SCALE) / size[1])})`;
  const k = Math.max(0, (r - CUT) / (full - CUT));
  const a = piece === "left" ? SKEW : -SKEW;
  return `${place} skewY(${a}deg) scaleY(${k.toFixed(5)}) skewY(${-a}deg)`;
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`;

/** How far a cube's label sits below where it ends up, in % of the frame's height. */
function labelOffset(cell: Cell, height: number, target: number) {
  return `translateY(${(((rise(cell, target) - rise(cell, height)) / frame[1]) * 100).toFixed(4)}%)`;
}

/** Which image shows a cube at this height. */
function frameIndex(height: number) {
  return Math.min(frames - 1, Math.max(0, Math.round((height - h0) / STEP)));
}

/** The image of a cube at this height. */
function image(cell: Cell, height: number) {
  return `${cell.dir}/${String(frameIndex(height)).padStart(2, "0")}.webp`;
}

/** Where a piece sits in its cell, in pixels of the image of a cube at this height: [x, y, width, height]. */
function rect(cell: Cell, height: number, piece: Piece) {
  const i = ORDER.indexOf(piece) * 4;
  return cell.pieces[frameIndex(height)].slice(i, i + 4) as unknown as [number, number, number, number];
}

/** Where each piece is in that image, as packed (see hero-blocks-sprites), and the image's size. */
function packed(cell: Cell, height: number) {
  const [top, left, right, base] = ORDER.map((p) => rect(cell, height, p));
  const row = top[3] + PAD;
  const baseY = row + Math.max(left[3], right[3]) + PAD;
  const at: Record<Piece, [number, number]> = { top: [0, 0], left: [0, row], right: [left[2] + PAD, row], base: [0, baseY] };
  const size = [Math.max(top[2], left[2] + PAD + right[2], base[2]), baseY + base[3]] as const;
  return { at, size };
}

/** How far a piece moves from its place in the image to its place in the cell, in pixels of the image. */
function offset(cell: Cell, height: number, piece: Piece) {
  const [x, y] = rect(cell, height, piece);
  const [px, py] = packed(cell, height).at[piece];
  return [x - px, y - py] as const;
}

/**
 * One cube: its render at its own height, in four pieces, first drawn flat
 * until it grows. Each piece is the whole image, in the same box, clipped to
 * its own rectangle and moved into place, so the browser lines every piece up
 * the same way: separate boxes would each be rounded to the pixel on their own
 * and could open hairline seams between them. A rectangle costs nothing to clip.
 */
function Cube({ cell, index, target }: { cell: Cell; index: number; target: number }) {
  const [cx, cy] = cell.crop;
  const [ax, ay] = cell.anchor;
  // The near corner of the base, in pixels of the image: the sides are squashed toward the line through it.
  const near = [(ax - cx) * SCALE, (ay + DEPTH - cy) * SCALE];
  const { at, size } = packed(cell, target);
  const [W, H] = size;
  const box: CSSProperties = {
    left: pct(cx / frame[0]),
    top: pct(cy / frame[1]),
    width: pct(W / SCALE / frame[0]),
    height: pct(H / SCALE / frame[1]),
    backgroundImage: `url(${image(cell, target)})`,
    backgroundSize: "100% 100%",
  };
  return PIECES.map((piece) => {
    const [, , w, h] = rect(cell, target, piece);
    const [px, py] = at[piece];
    const [dx, dy] = offset(cell, target, piece);
    return (
      <div
        key={piece}
        data-cube={index}
        data-piece={piece}
        className={`absolute bg-no-repeat ${piece === "base" ? "" : "will-change-transform"}`}
        style={{
          ...box,
          clipPath: `inset(${pct(py / H)} ${pct((W - px - w) / W)} ${pct((H - py - h) / H)} ${pct(px / W)})`,
          transformOrigin: `${pct((near[0] - dx) / W)} ${pct((near[1] - dy) / H)}`,
          transform: transform(cell, piece, h0, target),
        }}
      />
    );
  });
}

function Label({ cell, index, metric, target }: { cell: Cell; index: number; metric: Metric; target: number }) {
  // The top face's far corner, once the cube has grown; the wrapper carries it there.
  const [ax, ay, perUnit] = cell.anchor;
  return (
    <div data-label={index} aria-hidden className="absolute inset-0" style={{ transform: labelOffset(cell, h0, target) }}>
      <div
        className="animate-rise absolute -translate-x-1/2 -translate-y-full pb-[1.4cqw] text-center text-white [text-shadow:0_1px_10px_rgb(30_45_120/0.55)]"
        style={{ left: `${(ax / frame[0]) * 100}%`, top: `${((ay + perUnit * target) / frame[1]) * 100}%` }}
      >
        <p className="flex items-center justify-center gap-[0.2em] text-[clamp(18px,5.6cqw,27px)] font-extralight leading-none tracking-[-0.03em] tabular-nums">
          {metric.trend && <TrendArrow trend={metric.trend} />}
          <span>
            {/* Counted up by useGrowth, alongside its cube. */}
            <span data-value={index}>0</span>
            {metric.suffix && <span className="ml-0.5 text-[0.55em] text-white/75">{metric.suffix}</span>}
          </span>
        </p>
        <p className="mt-[0.35em] whitespace-nowrap text-[clamp(10px,2.6cqw,12.5px)] font-light text-white/90">
          {metric.label}
        </p>
      </div>
    </div>
  );
}

function TrendArrow({ trend }: { trend: "up" | "down" }) {
  return (
    <svg
      viewBox="0 0 14 16"
      className={`size-[0.5em] shrink-0 ${trend === "up" ? "text-[#ffd0c9]" : "text-[#dfe9ff]"}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={trend === "up" ? "M7 15V1M1 7l6-6 6 6" : "M7 1v14M1 9l6 6 6-6"} />
    </svg>
  );
}

/* --- Animation ----------------------------------------------------------- */

/** One cube's growth: its pieces' and label's animations, from one height and number to the next. */
type Run = { from: number; to: number; value0: number; value1: number; animations: Animation[] };

/** How far along a run is, eased; 1 once it has finished. */
function progress(run: Run) {
  return run.animations[0]?.effect?.getComputedTiming().progress ?? 1;
}

/**
 * Grows each cube from flat (or from where it stood) to its height, all at
 * once, while its number counts up alongside. The cubes and labels move by
 * Web Animations on transform alone, so the compositor runs them; only the
 * numbers are written each frame.
 */
function useGrowth(root: RefObject<HTMLDivElement | null>, heights: number[], values: number[]) {
  const runs = useRef<Run[]>([]);
  const key = `${heights.join(",")}|${values.join(",")}`;

  // Before paint, so a cube never shows a frame of its new render at its old place.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const [hs, vs] = key.split("|");
    const goalH = hs ? hs.split(",").map(Number) : [];
    const goalV = vs ? vs.split(",").map(Number) : [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Cubes that are no longer shown.
    runs.current.slice(goalH.length).forEach((run) => run.animations.forEach((a) => a.cancel()));

    // Where each cube starts from: flat, or where it stood mid-growth.
    const froms = goalH.map((_, i) => {
      const prev = runs.current[i];
      return prev ? prev.from + (prev.to - prev.from) * progress(prev) : h0;
    });
    const furthest = Math.max(0, ...goalH.map((to, i) => Math.abs(to - froms[i])));

    const next = goalH.map((to, i): Run => {
      const prev = runs.current[i];
      const p = prev ? progress(prev) : 0;
      const from = froms[i];
      const value0 = prev ? prev.value0 + (prev.value1 - prev.value0) * p : 0;
      prev?.animations.forEach((a) => a.cancel());

      const cell = CUBES[i];
      const share = furthest > 0 ? Math.abs(to - from) / furthest : 1;
      const timing: KeyframeAnimationOptions = {
        duration: reduce ? 0 : MIN_GROW_MS + (GROW_MS - MIN_GROW_MS) * share,
        easing: EASING,
        fill: "both",
      };
      const animations: Animation[] = [];
      for (const piece of MOVING) {
        const node = el.querySelector(`[data-cube="${i}"][data-piece="${piece}"]`);
        if (node) animations.push(node.animate([{ transform: transform(cell, piece, from, to) }, { transform: transform(cell, piece, to, to) }], timing));
      }
      const label = el.querySelector(`[data-label="${i}"]`);
      if (label) animations.push(label.animate([{ transform: labelOffset(cell, from, to) }, { transform: labelOffset(cell, to, to) }], timing));
      animations.forEach((a) => a.pause()); // held at the start until the renders are ready
      return { from, to, value0, value1: goalV[i] ?? 0, animations };
    });
    runs.current = next;

    const numbers = next.map((_, i) => el.querySelector(`[data-value="${i}"]`));
    let frameId = 0;
    const count = () => {
      next.forEach((run, i) => {
        const text = String(Math.round(run.value0 + (run.value1 - run.value0) * progress(run)));
        const node = numbers[i];
        if (node && node.textContent !== text) node.textContent = text;
      });
      if (next.some((run) => run.animations[0]?.playState === "running")) frameId = requestAnimationFrame(count);
    };
    count();

    // Wait for each cube's render, so none grows before it can be seen; then
    // for a frame to be drawn with them, so the one-off work of drawing a new
    // page (uploading its images, and so on) is done before anything moves.
    let live = true;
    const ready = next.map((run, i) => {
      const img = new Image();
      img.src = image(CUBES[i], run.to);
      return img.decode().catch(() => undefined);
    });
    void Promise.all(ready).then(() => {
      if (!live) return;
      frameId = requestAnimationFrame(() => {
        frameId = requestAnimationFrame(() => {
          next.forEach((run) => run.animations.forEach((a) => a.play()));
          frameId = requestAnimationFrame(count);
        });
      });
    });
    return () => {
      live = false;
      cancelAnimationFrame(frameId);
    };
  }, [root, key]);

  // Stop everything when the blocks go away; growing again starts from flat.
  useEffect(
    () => () => {
      runs.current.forEach((run) => run.animations.forEach((a) => a.cancel()));
      runs.current = [];
    },
    [],
  );
  return runs;
}
