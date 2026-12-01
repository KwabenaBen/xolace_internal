import type { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

import type { FunctionReturnType } from "convex/server";

import type { api } from "@convex/_generated/api";
import { endOfDayGmt, shortDay, toDateOnly } from "@convex/lib/dates";
import { isOwnerWorking, type LiveTaskStatus, type TaskKind } from "@convex/lib/validators";
import type { TaskView, UserSummary } from "@convex/lib/views";

import { isDueSoon, isOverdue, plural } from "@/components/board/board-stats";
import { LIVE_STATUS_ORDER } from "@/constants/labels";

/*
 The website's My Tasks page, worked out from its data (no React here): the hero's headline, the
 next three deadlines, what's waiting on you, the status filter, the task you're working on and
 the calendar's deadline days. Each list keeps the order the server sends (tasks.mine: soonest
 deadline first).
*/

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Each kind of task's icon: the up-next cards' picture and the list's thumbnails. */
export const KIND_ICONS: Record<TaskKind, IconName> = {
  code: "code-slash-outline",
  design: "color-palette-outline",
  content: "create-outline",
  operations: "construct-outline",
  other: "ellipse-outline",
};

/** Tasks still in your hands (to do, in progress, blocked, changes asked for), soonest first. */
export function inYourHands(owned: readonly TaskView[]): TaskView[] {
  return owned.filter((task) => isOwnerWorking(task.status));
}

/** The hero's cards: the next three deadlines still in your hands. */
export function upNext(owned: readonly TaskView[]): TaskView[] {
  return inYourHands(owned).slice(0, 3);
}

/** The bottom bar's task: the one you're working on with the nearest deadline, if any. */
export function workingOn(owned: readonly TaskView[]): TaskView | undefined {
  return owned.find((task) => task.status === "in_progress");
}

/** The hero's big line, with the words drawn over with a marker, and the sentence under it. */
export type Headline = { before: string; marked: string; after: string; sub: string };

/**
 * The hero's headline, the most pressing thing first: what's due this week (in your hands, not
 * late yet), else what's late, else that nothing's due this week, else that you're all caught up.
 * Only tasks in your hands count: one with a reviewer or a verifier is waiting on them.
 */
export function headline(owned: readonly TaskView[], waiting: number, now: number): Headline {
  const hands = inYourHands(owned);
  const due = hands.filter((task) => isDueSoon(task, now)).length;
  const late = hands.filter((task) => isOverdue(task, now)).length;
  const parts: string[] = [];
  if (due > 0 && late > 0)
    parts.push(late === 1 ? "one is already late" : `${late} are already late`);
  if (waiting > 0) {
    parts.push(
      waiting === 1 ? "one thing is waiting on you" : `${waiting} things are waiting on you`
    );
  }
  const said = parts.length > 0 ? `${capitalise(parts.join(", and "))}.` : null;

  if (due > 0) {
    return {
      before: "You've ",
      marked: plural(due, "task"),
      after: " due this week",
      sub: said ?? "Your next deadlines are beside this.",
    };
  }
  if (late > 0) {
    return {
      before: "",
      marked: plural(late, "task"),
      after: late === 1 ? " is late" : " are late",
      sub: said ?? "Ask for more time on the task if you need it.",
    };
  }
  if (hands.length > 0) {
    return {
      before: "",
      marked: "Nothing",
      after: " due this week",
      sub: said ?? `You've ${plural(hands.length, "open task")}, the next beside this.`,
    };
  }
  // Nothing in your hands, but decisions waiting: those are your work right now.
  if (waiting > 0) {
    return {
      before: "",
      marked: waiting === 1 ? "One thing" : `${waiting} things`,
      after: waiting === 1 ? " is waiting on you" : " are waiting on you",
      sub: "Nothing else is in your hands.",
    };
  }
  return {
    before: "You're ",
    marked: "all caught up",
    after: "",
    sub: said ?? "Nothing is waiting on you either.",
  };
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Morning", "Afternoon" or "Evening", by the team's clock (GMT, like every date in Cadence). */
export function partOfDay(now: number): string {
  const hour = new Date(now).getUTCHours();
  return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

type Reviews = FunctionReturnType<typeof api.reviews.waiting>;
type Requests = FunctionReturnType<typeof api.extensions.pending>;

/** Something waiting on your decision: a peer review, a task to verify, a request for more time. */
export type WaitingItem = {
  key: string;
  kind: "peer_review" | "verification" | "extension";
  taskId: string;
  title: string;
  featureTitle: string | undefined;
  /** Who asked. */
  person: UserSummary | null;
  /** "2 days ago" for a review; "until Fri 5 Dec" for a request. */
  when: string;
};

export const WAITING_WORDS: Record<WaitingItem["kind"], { label: string; verb: string }> = {
  peer_review: { label: "Peer review", verb: "Review" },
  verification: { label: "To verify", verb: "Verify" },
  extension: { label: "More time", verb: "Decide" },
};

/** Everything waiting on you, in My Tasks' order: peer reviews, tasks to verify, then requests. */
export function waitingItems(
  reviews: Reviews,
  requests: Requests,
  now: number,
  ago: (ms: number, now: number) => string
): WaitingItem[] {
  const review = (item: Reviews["peerReviews"][number]): WaitingItem => ({
    key: item.review._id,
    kind: item.review.stage === "peer_review" ? "peer_review" : "verification",
    taskId: item.task._id,
    title: item.task.title,
    featureTitle: item.feature?.title,
    person: item.review.submitter,
    when: ago(item.review._creationTime, now),
  });
  return [
    ...reviews.peerReviews.map(review),
    ...reviews.verifications.map(review),
    ...requests
      .filter((item) => item.canDecide)
      .map((item): WaitingItem => ({
        key: item.request._id,
        kind: "extension",
        taskId: item.task._id,
        title: item.task.title,
        featureTitle: item.feature.title,
        person: item.request.requester,
        when: `until ${shortDay(item.request.requestedDeadline, now)}`,
      })),
  ];
}

/** The list's filter: every task, or one status. */
export type StatusFilter = "all" | LiveTaskStatus;

/** How many of your tasks are at each status, in the workflow's order (those with none left out). */
export function statusCounts(
  owned: readonly TaskView[]
): { status: LiveTaskStatus; count: number }[] {
  return LIVE_STATUS_ORDER.map((status) => ({
    status,
    count: owned.filter((task) => task.status === status).length,
  })).filter((entry) => entry.count > 0);
}

/**
 * The tasks the list shows: at the status picked (if any), and due on the day picked (if any:
 * only unverified ones, as the calendar counts them). Open tasks come first, soonest deadline
 * first; verified ones (done, their old deadlines would otherwise lead) go to the end.
 */
export function filterTasks(
  owned: readonly TaskView[],
  status: StatusFilter,
  day: string | null
): TaskView[] {
  const shown = owned.filter(
    (task) =>
      (status === "all" || task.status === status) &&
      (day === null ||
        (task.status !== "verified" &&
          task.deadline !== undefined &&
          toDateOnly(task.deadline) === day))
  );
  return [
    ...shown.filter((task) => task.status !== "verified"),
    ...shown.filter((task) => task.status === "verified"),
  ];
}

/** A day on the calendar with your deadlines: how many, and whether any is late. */
export type DeadlineMark = { count: number; late: boolean };

/** Your unverified tasks' deadlines by GMT date ("2026-12-03"). */
export function deadlineMarks(owned: readonly TaskView[], now: number): Map<string, DeadlineMark> {
  const marks = new Map<string, DeadlineMark>();
  for (const task of owned) {
    if (task.deadline === undefined || task.status === "verified") continue;
    const date = toDateOnly(task.deadline);
    const mark = marks.get(date) ?? { count: 0, late: false };
    marks.set(date, { count: mark.count + 1, late: mark.late || isOverdue(task, now) });
  }
  return marks;
}

/** A month on the calendar: its year and month (0 = January). */
export type Month = { year: number; month: number };

export function monthOf(date: string): Month {
  const [year, month] = date.split("-").map(Number);
  return { year: year ?? 1970, month: (month ?? 1) - 1 };
}

export function shiftMonth({ year, month }: Month, by: number): Month {
  const index = year * 12 + month + by;
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}

/**
 * The month's calendar, Monday first: whole weeks of GMT dates from the Monday on or before the
 * 1st to the Sunday on or after the last day (the days either side are the next and last months').
 */
export function monthWeeks({ year, month }: Month): string[][] {
  const first = Date.UTC(year, month, 1);
  const last = Date.UTC(year, month + 1, 0);
  const DAY = 24 * 60 * 60 * 1000;
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY;
  const end = last + ((7 - new Date(last).getUTCDay()) % 7) * DAY;
  const weeks: string[][] = [];
  for (let day = start; day <= end; day += 7 * DAY) {
    weeks.push(Array.from({ length: 7 }, (_, i) => toDateOnly(day + i * DAY)));
  }
  return weeks;
}

/** "Wed 3 Dec" for a GMT date, as the list's day filter says it. */
export function dayLabel(date: string, now: number): string {
  const end = endOfDayGmt(date);
  return end === null ? date : shortDay(end, now);
}
