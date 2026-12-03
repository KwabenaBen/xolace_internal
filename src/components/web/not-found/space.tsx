import type { JSX } from "react";

import type { SpaceProps } from "./not-found-shape";

/**
 * The app's stand-in for the website's sky (space.web.tsx draws it on a canvas): the Not found
 * page only shows it on a computer, so the iPhone build never draws it.
 */
export function Space(_props: SpaceProps): JSX.Element | null {
  return null;
}
