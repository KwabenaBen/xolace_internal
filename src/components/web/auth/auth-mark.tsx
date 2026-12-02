import type { JSX } from "react";

import type { AuthMarkProps } from "./auth-mark-shape";

/**
 * The app's stand-in for the website's dot mark (auth-mark.web.tsx draws it on a canvas): the
 * signed-out pages only use it on a computer, so the iPhone build never draws it.
 */
export function AuthMark(_props: AuthMarkProps): JSX.Element | null {
  return null;
}

/** Same as the website's: in the app there is nothing to fly in. */
export function markWillFly(): boolean {
  return false;
}
