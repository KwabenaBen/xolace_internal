import { useEffect, useRef, useState, type JSX } from "react";

import { useWebReducedMotion } from "../motion";

import { CELL, DOTS_404, HEIGHT_404, rgb, WIDTH_404, type Dots404Props } from "./not-found-shape";

/** The canvas reaches this far past the number, so its dots fly in from around it. */
const PAD = 90;
const CANVAS_WIDTH = WIDTH_404 + PAD * 2;
const CANVAS_HEIGHT = HEIGHT_404 + PAD * 2;
const RADIUS = CELL * 0.38;
const FLIGHT = 1;

/**
 * The 404 in the dot wordmark's glyphs: its dots fly in from around it as the page opens, fading
 * in, and settle; the first 4's top dot is missing (it's the lost dot drifting on the left), a
 * faint dashed ring where it belongs. Reduce Motion: drawn in place.
 */
export function Dots404({ color }: Dots404Props): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useWebReducedMotion();
  const [ratio, setRatio] = useState(() =>
    typeof window === "undefined" ? 1 : window.devicePixelRatio || 1
  );
  // When the flight began: a redraw (a theme switch, a zoom) carries on rather than starting over.
  const flightStart = useRef<number | null>(null);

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
    if (flightStart.current === null) flightStart.current = performance.now();
    const from = flightStart.current;
    const ink = rgb(color);

    let seed = 23;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dots = DOTS_404.map((dot, i) => ({
      ...dot,
      x: PAD + dot.x,
      y: PAD + dot.y,
      fromX: random() * CANVAS_WIDTH,
      fromY: random() * CANVAS_HEIGHT,
      delay: i * 0.012 + random() * 0.15,
    }));
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    let frame = 0;

    const draw = (now: number) => {
      const t = reduceMotion ? 9 : Math.max(0, (now - from) / 1000);
      context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      let settled = true;
      for (const dot of dots) {
        if (dot.lost) continue;
        const p = Math.max(0, Math.min(1, (t - dot.delay) / FLIGHT));
        if (p < 1) settled = false;
        const e = ease(p);
        context.fillStyle = `rgba(${ink},${e})`;
        context.beginPath();
        context.arc(
          dot.fromX + (dot.x - dot.fromX) * e,
          dot.fromY + (dot.y - dot.fromY) * e,
          RADIUS,
          0,
          Math.PI * 2
        );
        context.fill();
      }
      // Where the lost dot belongs: a faint dashed ring, once the others have landed.
      const ring = Math.min(1, Math.max(0, t - 1.2)) * 0.5;
      if (ring < 0.5) settled = false;
      for (const dot of dots) {
        if (!dot.lost) continue;
        context.strokeStyle = `rgba(${ink},${ring})`;
        context.lineWidth = 1.5;
        context.setLineDash([3, 3]);
        context.beginPath();
        context.arc(dot.x, dot.y, RADIUS, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
      }
      if (!settled) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [color, ratio, reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="404"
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
