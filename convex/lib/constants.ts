/**
 * Constants shared by Convex functions and the app. Keep this file free of
 * server-only imports so the app can import it.
 */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Daily logs (Phase 5): how long each part may be, and how many tasks one log links. A weekday
 * log has the four parts; a weekend log is one optional line.
 */
export const DAILY_LOG_LIMITS = {
  done: 2000,
  next: 1000,
  blockers: 1000,
  weekendLine: 280,
  taskIds: 20,
  /** Edits per log (each is an activity entry): far more than a person needs in a day. */
  edits: 50,
} as const;

/**
 * Peer review and verification (Phase 6): a request's or decision's note, a proof link, how many
 * times an owner can take requests back on one task (each request is kept for good, so asking
 * and taking back can't go on for ever; past it, a request waits for its reviewer's decision),
 * and how many of a task's newest requests are read (all a decision needs).
 */
export const REVIEW_LIMITS = {
  note: 1000,
  url: 500,
  takeBacksPerTask: 50,
  readWindow: 200,
} as const;

/** How long an invite (and its code) stays usable. */
export const INVITE_DAYS = 14;

/**
 * The one message for every failed sign-up: no invite, wrong or expired code, or an existing
 * account. Using a single message means sign-up never reveals who is invited or registered.
 */
export const INVITE_REJECTED_MESSAGE =
  "We couldn't create your account. Check your email and invite code, or ask an admin for a new code.";

/**
 * Password reset codes (convex/passwords.ts): an admin issues one, the person uses it once, with
 * a new password, within `hours`; `attempts` wrong tries end it.
 */
export const RESET_CODE = { hours: 24, attempts: 5 } as const;

/**
 * The one message for every failed reset: unknown or deactivated email, no code, a wrong, used or
 * expired code. One message means the reset screen never reveals who has an account.
 */
export const RESET_REJECTED_MESSAGE =
  "That reset code doesn't work. Check your email and the code, or ask an admin for a new one.";

/**
 * The Activity page (Phase 7, website): the sidebar counts changes since you last looked up to
 * `unseenCap` (shown as "99+" past that), and "About me" follows at most `aboutTasks` tasks.
 */
export const ACTIVITY_LIMITS = { unseenCap: 100, aboutTasks: 400 } as const;
