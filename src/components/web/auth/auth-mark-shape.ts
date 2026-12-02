/**
 * The signed-out pages' mark: the "c" of the dot wordmark (its 5×7 glyph in
 * src/components/auth/dot-formations.ts, without the two empty rows above it), nine dots.
 */
const GLYPH = [".###.", "#....", "#....", "#....", ".###."];

export const MARK_DOTS: readonly { col: number; row: number }[] = GLYPH.flatMap((line, row) =>
  [...line].flatMap((cell, col) => (cell === "#" ? [{ col, row }] : []))
);

/** The dots in order round the letter (top right, along the top, down, along the bottom). */
export const MARK_ROUND: readonly number[] = [2, 1, 0, 3, 4, 5, 6, 7, 8];

export const MARK_WIDTH = 280;
export const MARK_HEIGHT = 300;

export type AuthMarkProps = {
  /** The dots' colour: a "#rrggbb" hex colour (the trails fade it out). */
  color: string;
  /** Fly the dots in (the first signed-out page this tab opens); else they're drawn in place. */
  fly: boolean;
  /** Signing in: the dots run round the letter. */
  spinning: boolean;
};
