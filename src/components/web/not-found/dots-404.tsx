import type { JSX } from "react";

import type { Dots404Props } from "./not-found-shape";

/**
 * The app's stand-in for the website's dotted 404 (dots-404.web.tsx draws it on a canvas): the
 * Not found page only shows it on a computer, so the iPhone build never draws it.
 */
export function Dots404(_props: Dots404Props): JSX.Element | null {
  return null;
}
