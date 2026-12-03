import { useEffect, useRef, type JSX } from "react";

import { colors, PAPER } from "@/components/ui/theme";

import { useWebReducedMotion } from "../motion";

import { LOST_AT, rgb, type SpaceProps } from "./not-found-shape";

/** The planet and its rim light, per theme (decoration on the canvas, not page colours). */
const LOOK = {
  dark: { dot: PAPER, planet: "#0F141C", glow: "120,170,255", stars: 0.55 },
  light: { dot: colors.ink, planet: "#EDE7D9", glow: "167,203,255", stars: 0.18 },
} as const;

const STAR_COUNT = 90;
const GRID = 16;
const LOST_RADIUS = 22;
/** The motion plays this long, then eases to a stop (no endless movement, no endless redraws). */
const MOVING = 18;
const SETTLE = 0.8;
/** Sharp enough on any screen; more would only cost drawing time. */
const MAX_RATIO = 2;

/**
 * The Not found page's sky (after the user's "404 in space" reference), drawn on one canvas that
 * fills its box: tiny stars that twinkle; the edge of a huge planet along the bottom, its surface a
 * grid of dots drifting slowly, a soft blue light on its rim (the reference's Earth); and the
 * lost dot, one of the sign-in mark's discs with its soft trail, drifting and turning slowly on
 * the left (the reference's astronaut). The planet is drawn once per size and theme and reused;
 * the motion settles after about twenty seconds. A resize or zoom redraws it sharp without
 * starting over. Reduce Motion: drawn still.
 */
export function Space({ dark }: SpaceProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useWebReducedMotion();
  // When the sky first appeared: a redraw (a resize, a theme switch) carries on from there.
  const shownAt = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    if (shownAt.current === null) shownAt.current = performance.now();
    const from = shownAt.current;
    const look = dark ? LOOK.dark : LOOK.light;
    const ink = rgb(look.dot);
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    // Time as the motion sees it: real time, then slowing smoothly to a stop after MOVING.
    const clock = (seconds: number) =>
      seconds < MOVING ? seconds : MOVING + SETTLE * (1 - Math.exp(-(seconds - MOVING) / SETTLE));

    let width = 0;
    let height = 0;
    let stars: { x: number; y: number; r: number; phase: number; speed: number }[] = [];
    // The planet's disc and rim light (still), and its dotted surface (slid sideways each frame).
    let planet: HTMLCanvasElement | null = null;
    let surface: HTMLCanvasElement | null = null;
    let radius = 0;
    let centreX = 0;
    let centreY = 0;
    let top = 0;
    let frame = 0;

    const layout = () => {
      const ratio = Math.min(MAX_RATIO, window.devicePixelRatio || 1);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      // A steady scatter of stars over the top of the sky (the same on every visit).
      let seed = 5;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      stars = Array.from({ length: STAR_COUNT }, () => ({
        x: random() * width,
        y: random() * height * 0.72,
        r: 0.6 + random() * 1.1,
        phase: random() * Math.PI * 2,
        speed: 0.6 + random() * 1.4,
      }));
      // A circle far wider than the page, its top showing along the bottom fifth.
      radius = width * 1.25;
      centreX = width * 0.55;
      centreY = height + radius - height * 0.2;
      top = centreY - radius;

      planet = paint(width, height, ratio, (ctx) => {
        const rim = ctx.createRadialGradient(
          centreX,
          centreY,
          radius - 4,
          centreX,
          centreY,
          radius + 70
        );
        rim.addColorStop(0, `rgba(${look.glow},0.55)`);
        rim.addColorStop(0.25, `rgba(${look.glow},0.18)`);
        rim.addColorStop(1, `rgba(${look.glow},0)`);
        ctx.fillStyle = rim;
        ctx.beginPath();
        ctx.arc(centreX, centreY, radius + 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = look.planet;
        ctx.beginPath();
        ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
        ctx.fill();
      });
      // Rows of dots one grid step wider than the page, fading with depth.
      const rows = Math.max(1, Math.ceil(height - top));
      surface = paint(width + GRID, rows, ratio, (ctx) => {
        for (let y = GRID / 2; y < rows; y += GRID) {
          const depth = Math.min(1, y / (height * 0.2));
          ctx.fillStyle = `rgba(${look.glow},${0.05 + 0.22 * (1 - depth)})`;
          ctx.beginPath();
          for (let x = 0; x < width + GRID; x += GRID) {
            ctx.moveTo(x + 1.6, y);
            ctx.arc(x, y, 1.6, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      });
    };

    const draw = (now: number) => {
      // A frame's timestamp can be a moment before the sky appeared: start from nought.
      const seconds = Math.max(0, (now - from) / 1000);
      const t = reduceMotion ? 4 : clock(seconds);
      context.clearRect(0, 0, width, height);

      for (const star of stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(t * star.speed + star.phase) ** 2;
        context.fillStyle = `rgba(${ink},${look.stars * twinkle})`;
        context.beginPath();
        context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        context.fill();
      }

      if (planet !== null) context.drawImage(planet, 0, 0, width, height);
      if (surface !== null) {
        context.save();
        context.beginPath();
        context.arc(centreX, centreY, radius - 3, 0, Math.PI * 2);
        context.clip();
        context.drawImage(surface, -GRID + ((t * 6) % GRID), top, width + GRID, height - top);
        context.restore();
      }

      // The lost dot: drifting and turning, its trail behind it; it fades in as the page opens.
      const appear = reduceMotion ? 1 : ease(Math.min(1, seconds / 1.6));
      const x = width * LOST_AT.x + Math.cos(t * 0.45) * 14;
      const y = height * LOST_AT.y + Math.sin(t * 0.7) * 10;
      const angle = -0.9 + Math.sin(t * 0.3) * 0.25;
      const tailX = x + Math.cos(angle) * 46;
      const tailY = y + Math.sin(angle) * 46;
      const trail = context.createLinearGradient(x, y, tailX, tailY);
      trail.addColorStop(0, `rgba(${ink},${0.4 * appear})`);
      trail.addColorStop(1, `rgba(${ink},0)`);
      context.strokeStyle = trail;
      context.lineWidth = LOST_RADIUS * 2;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(tailX, tailY);
      context.stroke();
      const shade = context.createRadialGradient(
        x - LOST_RADIUS * 0.35,
        y - LOST_RADIUS * 0.35,
        LOST_RADIUS * 0.1,
        x,
        y,
        LOST_RADIUS
      );
      shade.addColorStop(0, `rgba(${ink},${appear})`);
      shade.addColorStop(1, `rgba(${ink},${0.86 * appear})`);
      context.fillStyle = shade;
      context.beginPath();
      context.arc(x, y, LOST_RADIUS, 0, Math.PI * 2);
      context.fill();

      // Keep going until the motion has settled (a still picture needs no more frames).
      const still = reduceMotion || seconds > MOVING + SETTLE * 6;
      if (!still) frame = requestAnimationFrame(draw);
    };

    const redraw = () => {
      layout();
      cancelAnimationFrame(frame);
      // At once (a resize clears the canvas), then on with the motion.
      draw(performance.now());
    };
    redraw();
    // The box changes size with the window (and the offline banner); a zoom changes the ratio.
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    window.addEventListener("resize", redraw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", redraw);
    };
  }, [dark, reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}

/** Paints once onto an offscreen canvas of the given size (for drawing again each frame). */
function paint(
  width: number,
  height: number,
  ratio: number,
  draw: (context: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const context = canvas.getContext("2d");
  if (context !== null) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(context);
  }
  return canvas;
}
