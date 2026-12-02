import { addDays, calendarDaysBetween, formatDeadline } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { isOverdue } from "@/components/board/board-stats";

import { weekDates, type LogView } from "@/components/logs/log-days";
import { lastActiveWords } from "@/components/web/activity/activity-data";

/**
 * What the website's person page (one person's work on one feature) works out from the feature's
 * tasks: where their tasks are, their deadlines in order, the timeline's span, what they still
 * have to deliver, how each review they do stands, and their week of logs.
 */

/** The header's strip: their tasks by where they are, after the Crextio pin's row of pills. */
export type WorkGroup = { key: "verified" | "with" | "hands" | "blocked"; label: string };

export const WORK_GROUPS: readonly (WorkGroup & { statuses: readonly TaskView["status"][] })[] = [
  { key: "verified", label: "Verified", statuses: ["verified"] },
  { key: "with", label: "With a reviewer", statuses: ["in_peer_review", "submitted"] },
  { key: "hands", label: "In hand", statuses: ["todo", "in_progress", "changes_requested"] },
  { key: "blocked", label: "Blocked", statuses: ["blocked"] },
];

/**
 * How many of their tasks are in each group (groups with none left out). Tasks still with them
 * read "In their hands", or "In your hands" on your own page.
 */
export function workSplit(
  owns: readonly TaskView[],
  isMe: boolean
): { group: WorkGroup; count: number }[] {
  return WORK_GROUPS.map(({ statuses, ...group }) => ({
    group:
      group.key === "hands"
        ? { ...group, label: isMe ? "In your hands" : "In their hands" }
        : group,
    count: owns.filter((task) => statuses.includes(task.status)).length,
  })).filter((entry) => entry.count > 0);
}

/** Their tasks still open (not verified), the most urgent first (the most late, or the soonest). */
export function openByDeadline(owns: readonly TaskView[]): TaskView[] {
  const deadline = (task: TaskView) => task.deadline ?? Number.POSITIVE_INFINITY;
  return owns
    .filter((task) => task.status !== "verified")
    .sort((a, b) => deadline(a) - deadline(b) || a._creationTime - b._creationTime);
}

/**
 * Where a task stands against its deadline, for the ring: days late (by GMT calendar day) or days
 * left, and how much of the time from when it was set to its deadline has gone (0 to 1).
 */
export type Countdown = { late: number; left: number; used: number };

export function countdown(task: TaskView, now: number): Countdown | null {
  if (task.deadline === undefined) return null;
  const days = calendarDaysBetween(now, task.deadline);
  const span = task.deadline - task._creationTime;
  const used = span <= 0 ? 1 : Math.max(0, Math.min(1, (now - task._creationTime) / span));
  return { late: days < 0 ? -days : 0, left: days > 0 ? days : 0, used: days < 0 ? 1 : used };
}

/** "5 days late", "Due today", "Due 4 Dec · in 2 days", or "Done 3 Dec" (a task card's line). */
export function dueLine(task: TaskView, now: number): string {
  if (task.status === "verified") {
    return task.verifiedAt === undefined ? "Done" : `Done ${formatDeadline(task.verifiedAt, now)}`;
  }
  if (task.deadline === undefined) return "No deadline";
  const days = calendarDaysBetween(now, task.deadline);
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  if (days === 0) return "Due today";
  return `Due ${formatDeadline(task.deadline, now)} · in ${days} ${days === 1 ? "day" : "days"}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Late now (open past its deadline), or verified only after its deadline had passed: the
 * Deadlines card's "late" count.
 */
export function wasLate(task: TaskView, now: number): boolean {
  if (isOverdue(task, now)) return true;
  return (
    task.status === "verified" &&
    task.verifiedAt !== undefined &&
    task.deadline !== undefined &&
    task.verifiedAt > task.deadline
  );
}

/**
 * The Deadlines card's span (after AIZCRM's weekly tasks): from the Monday before their first task
 * was set to a few days after the last date it must show (a deadline, the feature's, or today),
 * with a tick on Mondays, every week or every few weeks so that at most 8 show.
 */
export type Span = { from: number; to: number; ticks: number[] };

export function timelineSpan(
  owns: readonly TaskView[],
  featureDeadline: number,
  now: number
): Span {
  const starts = owns.map((task) => task._creationTime);
  const ends = owns.map((task) => task.verifiedAt ?? task.deadline ?? task._creationTime);
  const first = Math.min(now, ...starts);
  const last = Math.max(now, featureDeadline, ...ends);
  // Back to that week's Monday (GMT), at midnight.
  const firstDay = new Date(first);
  const fromMonday = (firstDay.getUTCDay() + 6) % 7;
  const from =
    Date.UTC(firstDay.getUTCFullYear(), firstDay.getUTCMonth(), firstDay.getUTCDate()) -
    fromMonday * DAY_MS;
  const to = last + 3 * DAY_MS;
  const weeks = Math.ceil((to - from) / (7 * DAY_MS));
  const every = Math.max(1, Math.ceil(weeks / 8));
  const ticks: number[] = [];
  for (let tick = from; tick <= to; tick += every * 7 * DAY_MS) ticks.push(tick);
  return { from, to, ticks };
}

/** Where a moment sits along the span, as a share of its width (0 to 1). */
export function along(span: Span, at: number): number {
  return Math.max(0, Math.min(1, (at - span.from) / (span.to - span.from)));
}

/** A task's bar: from when it was set to its deadline (a verified one, to when it was verified). */
export function barOf(task: TaskView): { start: number; end: number } {
  const end =
    task.status === "verified" && task.verifiedAt !== undefined
      ? task.verifiedAt
      : (task.deadline ?? task._creationTime);
  return { start: task._creationTime, end: Math.max(end, task._creationTime) };
}

/**
 * What they have to deliver: each task's acceptance criteria, still-open tasks first. A
 * criterion counts as delivered once its task is verified (as on the phone's task cards).
 */
export type DeliverGroup = { task: TaskView; met: boolean; criteria: string[] };

export function deliverables(owns: readonly TaskView[]): DeliverGroup[] {
  return [...owns]
    .sort((a, b) => Number(a.status === "verified") - Number(b.status === "verified"))
    .map((task) => ({
      task,
      met: task.status === "verified",
      criteria: task.acceptanceCriteria,
    }))
    .filter((group) => group.criteria.length > 0);
}

/** The groups cut down to their first `limit` criteria in all (a group left empty is dropped). */
export function firstRows(groups: readonly DeliverGroup[], limit: number): DeliverGroup[] {
  const kept: DeliverGroup[] = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    const criteria = group.criteria.slice(0, left);
    left -= criteria.length;
    kept.push({ ...group, criteria });
  }
  return kept;
}

/** How a code task they peer-review stands, from their side. */
export type ReviewStand = "waiting" | "changes" | "approved" | "working";

export function reviewStand(task: TaskView): ReviewStand {
  if (task.status === "in_peer_review") return "waiting";
  if (task.status === "changes_requested") return "changes";
  if (task.status === "submitted" || task.status === "verified") return "approved";
  return "working";
}

/** The Monday-to-Friday of the week holding `today`: the week of logs. */
export function workWeek(today: string): string[] {
  return weekDates(today).slice(0, 5);
}

/** A weekday's log and missed mark, from one person's range. */
export function dayEntry(
  date: string,
  logs: readonly LogView[],
  missed: readonly string[]
): { log: LogView | null; missed: boolean } {
  return {
    log: logs.find((log) => log.date === date) ?? null,
    missed: missed.includes(date),
  };
}

/** The range to ask for: the work week (Monday to Friday). */
export function weekRangeArgs(today: string): { from: string; to: string } {
  const week = workWeek(today);
  return { from: week[0], to: week[4] ?? addDays(week[0], 4) ?? week[0] };
}

/** "Active 12 min ago", "Active 5 h ago", "Active on Fri", "Active just now". */
export function activeWords(at: number, now: number): string {
  const words = lastActiveWords(at, now);
  if (words === "just now") return "Active just now";
  return /^\d+ (min|h)$/.test(words) ? `Active ${words} ago` : `Active on ${words}`;
}
