/**
 * The Not found page's drawings (after the user's "404 in space" reference): the 404 in the dot
 * wordmark's 5×7 glyphs (src/components/auth/dot-formations.ts), one of its dots missing (the
 * lost dot drifting on the left, the reference's astronaut).
 */
const GLYPHS: Record<"4" | "0", readonly string[]> = {
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
};

/** Each glyph cell's size on screen (px), and the gap between glyphs (in cells). */
export const CELL = 20;
const GLYPH_GAP = 2;

export type Dot404 = { x: number; y: number; lost: boolean };

/** The 404's dots, left to right, in px from its top-left; the first 4's top dot is the lost one. */
export const DOTS_404: readonly Dot404[] = (["4", "0", "4"] as const).flatMap((glyph, k) =>
  GLYPHS[glyph].flatMap((line, row) =>
    [...line].flatMap((cell, col) =>
      cell === "#"
        ? [
            {
              x: (k * (5 + GLYPH_GAP) + col) * CELL + CELL / 2,
              y: row * CELL + CELL / 2,
              lost: k === 0 && row === 0,
            },
          ]
        : []
    )
  )
);

export const WIDTH_404 = (3 * 5 + 2 * GLYPH_GAP) * CELL;
export const HEIGHT_404 = 7 * CELL;

/** Where the lost dot drifts, as shares of the page (the reference's astronaut, left of centre). */
export const LOST_AT = { x: 0.32, y: 0.42 };

export type SpaceProps = {
  dark: boolean;
};

export type Dots404Props = {
  /** The dots' colour, "#rrggbb". */
  color: string;
};

/** "#rrggbb" as "r,g,b", for the canvases' rgba() colours. */
export function rgb(hex: string): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
