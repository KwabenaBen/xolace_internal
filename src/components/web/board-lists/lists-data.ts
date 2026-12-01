import type { FunctionReturnType } from "convex/server";

import type { api } from "@convex/_generated/api";
import { calendarDaysBetween, shortDay } from "@convex/lib/dates";
import { isLateExtension } from "@convex/lib/lateRule";
import type { FeatureSummary, TaskView, UserSummary } from "@convex/lib/views";

import type { BoardListView } from "@/components/board/board-lists";
import type { BoardGroup } from "@/components/board/board-stats";
import { colors } from "@/components/ui/theme";

/*
 * The website's Board lists (due this week, overdue, waiting), in plain functions: their names,
 * groups by feature in order of urgency, how late, the next seven days, the card in the spotlight,
 * who has what, and what's waiting on you. No React here.
 */

export const LISTS: Record<BoardListView, { label: string; dot: string; subtitle: string }> = {
  "due-this-week": {
    label: "Due this week",
    dot: colors.yellow,
    subtitle: "Unverified tasks due in the next 7 days, by feature.",
  },
  overdue: {
    label: "Overdue",
    dot: colors.red,
    subtitle: "Unverified tasks past their deadline, by feature.",
  },
  waiting: {
    label: "Waiting",
    dot: colors.lavender,
    subtitle: "Reviews, requests for more time and proposals, waiting for a decision.",
  },
};
export const LIST_ORDER: BoardListView[] = ["due-this-week", "overdue", "waiting"];

export type Request = FunctionReturnType<typeof api.extensions.pending>[number];
type Reviews = FunctionReturnType<typeof api.reviews.waiting>;

/**
 * Groups in order of urgency: the feature with the earliest deadline among its tasks first, and
 * its tasks earliest first (the most late, or the soonest due). Tasks with no deadline go last.
 */
export function byUrgency(groups: readonly BoardGroup[]): BoardGroup[] {
  const deadline = (task: TaskView) => task.deadline ?? Number.POSITIVE_INFINITY;
  return groups
    .map((group) => ({
      ...group,
      tasks: [...group.tasks].sort((a, b) => deadline(a) - deadline(b)),
    }))
    .sort((a, b) => deadline(a.tasks[0]) - deadline(b.tasks[0]));
}

/** Groups keeping only the tasks that pass, and features with any left. */
export function keepTasks(
  groups: readonly BoardGroup[],
  keep: (task: TaskView) => boolean
): BoardGroup[] {
  return groups.flatMap((group) => {
    const tasks = group.tasks.filter(keep);
    return tasks.length > 0 ? [{ ...group, tasks }] : [];
  });
}

/** How many days late a task is (1 for yesterday's deadline), by GMT calendar day. */
export function daysLate(task: TaskView, now: number): number {
  return task.deadline === undefined ? 0 : calendarDaysBetween(task.deadline, now);
}

/** The "How late" card's bands. */
export const LATE_BANDS = [
  { label: "1–3 days", from: 1, to: 3, fill: colors.peach },
  { label: "4–7 days", from: 4, to: 7, fill: colors.orange },
  { label: "1–2 weeks", from: 8, to: 14, fill: colors.red },
  { label: "2 weeks +", from: 15, to: Number.POSITIVE_INFINITY, fill: colors.lateCard },
] as const;

export function inBand(task: TaskView, band: number, now: number): boolean {
  const late = daysLate(task, now);
  return late >= LATE_BANDS[band].from && late <= LATE_BANDS[band].to;
}

/** Which of the next seven days (0 = today) a task is due on, by GMT calendar day. */
export function dueDay(task: TaskView, now: number): number {
  return task.deadline === undefined
    ? -1
    : Math.min(6, Math.max(0, calendarDaysBetween(now, task.deadline)));
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The next seven days from today: "Tue" and its date ("1"), for the day strip. */
export function nextSevenDays(now: number): { weekday: string; date: number; spoken: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const ms = now + i * 24 * 60 * 60 * 1000;
    const d = new Date(ms);
    return {
      weekday: WEEKDAYS[d.getUTCDay()],
      date: d.getUTCDate(),
      spoken: i === 0 ? "Today" : i === 1 ? "Tomorrow" : shortDay(ms, now),
    };
  });
}

/** "Tomorrow", "In 3 days", "Today": a relative day with a capital, for big type. */
export function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The soonest unverified task due after the next seven days: the empty Due this week's hint. */
export function nextDeadlineAfterWeek(
  groups: readonly BoardGroup[],
  now: number
): { task: TaskView; feature: FeatureSummary } | null {
  let best: { task: TaskView; feature: FeatureSummary } | null = null;
  for (const group of groups) {
    for (const task of group.tasks) {
      if (task.status === "verified" || task.deadline === undefined) continue;
      if (calendarDaysBetween(now, task.deadline) < 7) continue;
      if (best === null || task.deadline < (best.task.deadline ?? 0)) {
        best = { task, feature: group.feature };
      }
    }
  }
  return best;
}

/** Tasks with their peer reviewer or a verifier: the Waiting page's first section. */
export function inReview(groups: readonly BoardGroup[]): BoardGroup[] {
  return keepTasks(
    groups,
    (task) => task.status === "in_peer_review" || task.status === "submitted"
  );
}

/** Whether approving a request would count as late (the late rule, with its saved window). */
export function wouldBeLate(request: Request, lateWindowHours: number): boolean {
  return isLateExtension({
    type: request.request.type,
    requestedAt: request.request.requestedAt,
    currentDeadline: request.request.currentDeadline,
    windowHours: request.request.lateWindowHours ?? lateWindowHours,
  });
}

/**
 * What a task waiting on you asks of you, by task id: Review (a peer review, or a proposal for
 * admins) or Verify. A request for more time is its own thing (`canDecide`): the same task can
 * also be waiting to be verified, and one word mustn't hide the other.
 */
export function tasksWaitingOnYou(
  reviews: Reviews,
  proposals: readonly TaskView[] | null
): Map<string, "Review" | "Verify"> {
  const words = new Map<string, "Review" | "Verify">();
  for (const row of reviews.peerReviews) words.set(row.task._id, "Review");
  for (const row of reviews.verifications) words.set(row.task._id, "Verify");
  for (const task of proposals ?? []) words.set(task._id, "Review");
  return words;
}

/**
 * Waiting groups in the order things started waiting, oldest first (rows, and groups by their
 * oldest row), so the page reads from what's waited longest. Unknown starts (a peer review's)
 * go after the known ones.
 */
export function byWaiting(
  groups: readonly BoardGroup[],
  since: (task: TaskView) => number | undefined
): BoardGroup[] {
  const at = (task: TaskView) => since(task) ?? Number.POSITIVE_INFINITY;
  return groups
    .map((group) => ({ ...group, tasks: [...group.tasks].sort((a, b) => at(a) - at(b)) }))
    .sort((a, b) => at(a.tasks[0]) - at(b.tasks[0]));
}

/** Who a task in review is with: "You (peer review)", "Kofi (peer review)", "You (to verify)". */
export function withWhom(task: TaskView, meId: string, youVerify: boolean): string {
  if (task.status === "in_peer_review") {
    const reviewer = task.peerReviewer;
    const name =
      reviewer === null ? "Its reviewer" : reviewer._id === meId ? "You" : firstName(reviewer.name);
    return `${name} (peer review)`;
  }
  return youVerify ? "You (to verify)" : "Waiting to be verified";
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/**
 * The people with something in this list, with how many, in the Board's order (you first, then
 * by name): the owner chips.
 */
export function peopleIn(
  owners: readonly (UserSummary | null)[],
  meId: string
): { person: UserSummary; count: number }[] {
  const counts = new Map<string, { person: UserSummary; count: number }>();
  for (const owner of owners) {
    if (owner === null) continue;
    const entry = counts.get(owner._id) ?? { person: owner, count: 0 };
    entry.count += 1;
    counts.set(owner._id, entry);
  }
  return [...counts.values()].sort((a, b) =>
    a.person._id === meId
      ? -1
      : b.person._id === meId
        ? 1
        : a.person.name.localeCompare(b.person.name)
  );
}

/** The thing that's waited longest on the Waiting page (when it started waiting is known). */
export type Longest =
  | { kind: "task"; task: TaskView; feature: FeatureSummary; since: number }
  | { kind: "request"; request: Request; since: number };

export function waitingLongest(
  review: readonly BoardGroup[],
  requests: readonly Request[],
  proposals: readonly BoardGroup[]
): Longest | null {
  const candidates: Longest[] = [
    // A peer review's start isn't on the task; a submission's is.
    ...review.flatMap((group) =>
      group.tasks
        .filter((task) => task.status === "submitted" && task.submittedAt !== undefined)
        .map((task) => ({
          kind: "task" as const,
          task,
          feature: group.feature,
          since: task.submittedAt ?? 0,
        }))
    ),
    ...requests.map((request) => ({
      kind: "request" as const,
      request,
      since: request.request.requestedAt,
    })),
    ...proposals.flatMap((group) =>
      group.tasks.map((task) => ({
        kind: "task" as const,
        task,
        feature: group.feature,
        since: task._creationTime,
      }))
    ),
  ];
  return candidates.sort((a, b) => a.since - b.since)[0] ?? null;
}

/**
 * "5 days", "3 h", "just now": how long something has waited. Under a day it's hours (20 minutes
 * across midnight isn't "1 day"); past that, GMT calendar days.
 */
export function waitedFor(since: number, now: number): string {
  const hours = Math.floor((now - since) / (60 * 60 * 1000));
  if (hours < 24) return hours >= 1 ? `${hours} h` : "just now";
  const days = calendarDaysBetween(since, now);
  return `${days} ${days === 1 ? "day" : "days"}`;
}
