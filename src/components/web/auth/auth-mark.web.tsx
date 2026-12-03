import { useEffect, useRef, useState, type JSX } from "react";

import { useWebReducedMotion } from "../motion";

import {
  MARK_DOTS,
  MARK_HEIGHT,
  MARK_ROUND,
  MARK_WIDTH,
  type AuthMarkProps,
} from "./auth-mark-shape";

/** Whether a signed-out page has already flown the dots in, in this tab (they fly once). */
let flownIn = false;

const RADIUS = 21;
const STEP = 52;
const ORIGIN_X = 60;
const ORIGIN_Y = 56;
/** Each dot's trail: up and to the right, like the reference clip's cylinders seen at an angle. */
const TRAIL_X = 34;
const TRAIL_Y = -40;
const FLIGHT = 1.15;
/**
 * The canvas reaches this far past the mark on every side, so the dots fly in from around it
 * instead of being cut off at its edge. It never takes a click.
 */
const PAD = 70;
const CANVAS_WIDTH = MARK_WIDTH + PAD * 2;
const CANVAS_HEIGHT = MARK_HEIGHT + PAD * 2;

/**
 * Cadence's mark on the signed-out pages (after the user's "Stated" login clip): the "c" of the
 * dot wordmark, nine large discs, each with a soft trail behind it. With `fly` (the first page
 * this tab opens) the dots fly in from around it, fading in, and settle, their trails growing as
 * they land; `spinning` turns it into the loader while signing in (the dots run round the
 * letter). Drawn on a 2D canvas (no Skia on the website), sharp at any zoom. Reduce Motion:
 * drawn still, and the loader holds still too.
 */
export function AuthMark({ color, fly, spinning }: AuthMarkProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useWebReducedMotion();
  // When this mark's flight began (null until it does): a redraw (the loader, a theme switch)
  // carries on from there rather than flying again.
  const flightStart = useRef<number | null>(null);
  const [ratio, setRatio] = useState(() =>
    typeof window === "undefined" ? 1 : window.devicePixelRatio || 1
  );

  // Browser zoom changes the pixel ratio: redraw sharp.
  useEffect(() => {
    const update = () => setRatio(window.devicePixelRatio || 1);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    canvas.width = Math.round(CANVAS_WIDTH * ratio);
    canvas.height = Math.round(CANVAS_HEIGHT * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const flies = fly && !reduceMotion;
    if (flies && flightStart.current === null) {
      flightStart.current = performance.now();
      flownIn = true;
    }
    const flightFrom = flightStart.current ?? 0;
    // A steady scatter around the mark (the same each time), and a wave of departures.
    let seed = 11;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dots = MARK_DOTS.map(({ col, row }, i) => ({
      x: PAD + ORIGIN_X + col * STEP,
      y: PAD + ORIGIN_Y + row * STEP,
      fromX: random() * CANVAS_WIDTH,
      fromY: random() < 0.5 ? random() * PAD : CANVAS_HEIGHT - random() * PAD,
      delay: i * 0.05 + random() * 0.1,
    }));
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    const spinFrom = performance.now();
    let frame = 0;

    const place = (i: number, now: number) => {
      const dot = dots[i];
      if (spinning && !reduceMotion) {
        // Each dot slides to the next place round the "c", on a loop.
        // A frame's timestamp can be a moment before the loader began: never count back from
        // there (a negative place round the "c" would have no dot).
        const elapsed = Math.max(0, (now - spinFrom) / 1000);
        const k = (elapsed * 7 + MARK_ROUND.indexOf(i)) % MARK_ROUND.length;
        const a = Math.floor(k);
        const from = dots[MARK_ROUND[a]];
        const to = dots[MARK_ROUND[(a + 1) % MARK_ROUND.length]];
        const f = k - a;
        return {
          x: from.x + (to.x - from.x) * f,
          y: from.y + (to.y - from.y) * f,
          alpha: 1,
          trail: 0.7,
          landed: true,
        };
      }
      const p = flies
        ? Math.max(0, Math.min(1, ((now - flightFrom) / 1000 - dot.delay) / FLIGHT))
        : 1;
      const e = ease(p);
      return {
        x: dot.fromX + (dot.x - dot.fromX) * e,
        y: dot.fromY + (dot.y - dot.fromY) * e,
        alpha: e,
        trail: Math.max(0, (p - 0.55) / 0.45),
        landed: p >= 1,
      };
    };

    const draw = (now: number) => {
      const spots = dots.map((_, i) => place(i, now));
      context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      // Every trail first, then the discs over them.
      context.lineCap = "round";
      context.lineWidth = RADIUS * 2;
      for (const spot of spots) {
        if (spot.alpha === 0 || spot.trail === 0) continue;
        const endX = spot.x + TRAIL_X * spot.trail;
        const endY = spot.y + TRAIL_Y * spot.trail;
        const fade = context.createLinearGradient(spot.x, spot.y, endX, endY);
        fade.addColorStop(0, withAlpha(color, 0.42 * spot.alpha));
        fade.addColorStop(1, withAlpha(color, 0));
        context.strokeStyle = fade;
        context.beginPath();
        context.moveTo(spot.x, spot.y);
        context.lineTo(endX, endY);
        context.stroke();
      }
      for (const spot of spots) {
        if (spot.alpha === 0) continue;
        const shade = context.createRadialGradient(
          spot.x - RADIUS * 0.35,
          spot.y - RADIUS * 0.35,
          RADIUS * 0.1,
          spot.x,
          spot.y,
          RADIUS
        );
        shade.addColorStop(0, withAlpha(color, spot.alpha));
        shade.addColorStop(1, withAlpha(color, 0.86 * spot.alpha));
        context.fillStyle = shade;
        context.beginPath();
        context.arc(spot.x, spot.y, RADIUS, 0, Math.PI * 2);
        context.fill();
      }
      const settled = spots.every((spot) => spot.landed);
      if ((spinning && !reduceMotion) || !settled) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [color, fly, spinning, reduceMotion, ratio]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Cadence"
      style={{
        position: "absolute",
        left: -PAD,
        top: -PAD,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}

/** Whether the dots will fly in on the next page (none has flown them in this tab yet). */
export function markWillFly(): boolean {
  return !flownIn;
}

/** A "#rrggbb" colour with an alpha, for the canvas gradients (the mark's colours are hex). */
function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex === null) return color;
  const n = parseInt(hex[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
