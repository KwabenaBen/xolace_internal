import type { Ionicons } from "@expo/vector-icons";
import type { FunctionReturnType } from "convex/server";
import type { ComponentProps } from "react";

import type { api } from "@convex/_generated/api";
import type { ActivityKind } from "@convex/lib/activityKinds";
import { calendarDaysBetween, endOfDayGmt, shortDay } from "@convex/lib/dates";
import { isLateExtension } from "@convex/lib/lateRule";

import { describeActivity, type ActivityItem } from "@/components/activity/describe";
import type { BoardGroup } from "@/components/board/board-stats";
import { colors, type PageColors } from "@/components/ui/theme";

/*
 * The website's Activity page, in plain functions: each change's marker on the timeline, how
 * changes group, the days, the sentence with its task as a tag, what's new since you last looked,
 * what still waits on you, and the people column's lines. No React here.
 */

export type IconName = ComponentProps<typeof Ionicons>["name"];

export type KindTab = "all" | ActivityKind;
/** The feed's tabs, after the Tasktally pin's "All / Channel / Groups". */
export const KIND_TABS: { value: KindTab; label: string; icon: IconName }[] = [
  { value: "all", label: "All", icon: "pulse-outline" },
  { value: "work", label: "Work", icon: "trending-up-outline" },
  { value: "reviews", label: "Reviews", icon: "git-pull-request-outline" },
  { value: "comments", label: "Comments", icon: "chatbubble-ellipses-outline" },
  { value: "logs", label: "Logs", icon: "book-outline" },
  { value: "team", label: "Team", icon: "people-outline" },
];

/** "No reviews", for "No reviews about you from Kofi yet." */
export const EMPTY_WORDS: Record<KindTab, string> = {
  all: "Nothing",
  work: "No work updates",
  reviews: "No reviews",
  comments: "No comments",
  logs: "No logs",
  team: "No team changes",
};

/**
 * A change's marker on the timeline (the Activity Log pin's coloured circles): a sticker colour
 * (the same in both themes, with ink that reads on it) or the page's raised grey for quiet ones.
 */
export type Look = { fill: string; ink: string; icon: IconName };

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

export function lookOf(item: ActivityItem, c: PageColors): Look {
  const after = record(item.after);
  const sticker = (fill: string, icon: IconName): Look => ({ fill, ink: colors.ink, icon });
  const alarm = (fill: string, icon: IconName): Look => ({ fill, ink: colors.white, icon });
  const quiet = (icon: IconName): Look => ({ fill: c.panelRaised, ink: c.text, icon });
  switch (item.action) {
    case "task.created":
      return sticker(colors.sky, "add-outline");
    case "task.updated":
      return after.countsAsLate === true
        ? sticker(colors.peach, "calendar-outline")
        : sticker(colors.sky, "create-outline");
    case "task.update_posted":
      return after.status === "blocked"
        ? alarm(colors.orange, "hand-left-outline")
        : sticker(colors.sky, "trending-up-outline");
    case "task.became_overdue":
      return alarm(colors.red, "alarm-outline");
    case "task.proposed":
      return sticker(colors.lavender, "bulb-outline");
    case "task.proposal_approved":
    case "task.peer_review_approved":
    case "task.verified":
      return sticker(colors.green, "checkmark-done-outline");
    case "task.proposal_declined":
    case "extension.declined":
      return quiet("close-outline");
    case "task.peer_review_requested":
      return sticker(colors.peach, "git-pull-request-outline");
    case "task.submitted":
      return sticker(colors.peach, "paper-plane-outline");
    case "task.peer_review_changes_requested":
    case "task.changes_requested":
      return alarm(colors.red, "arrow-undo-outline");
    case "task.review_withdrawn":
    case "extension.withdrawn":
    case "extension.closed":
      return quiet("return-down-back-outline");
    case "extension.requested":
      return sticker(colors.yellow, "time-outline");
    case "extension.approved":
      return after.countsAsLate === true
        ? sticker(colors.peach, "time-outline")
        : sticker(colors.green, "time-outline");
    case "feature.shipped":
      return sticker(colors.lime, "rocket-outline");
    case "comment.added":
      return sticker(colors.lavender, "chatbubble-ellipses-outline");
    case "dailyLog.written":
    case "dailyLog.edited":
      return sticker(colors.yellow, "book-outline");
    case "dailyLog.missed":
      return quiet("moon-outline");
    case "invite.created":
    case "invite.code_renewed":
    case "invite.revoked":
      return sticker(colors.pink, "mail-outline");
    case "user.password_reset_issued":
    case "user.password_reset":
      return sticker(colors.pink, "key-outline");
    case "setting.created":
    case "setting.updated":
      return sticker(colors.pink, "options-outline");
    default:
      if (item.action.startsWith("feature.")) return sticker(colors.cream, "flag-outline");
      if (item.action.startsWith("user.")) return sticker(colors.pink, "people-outline");
      return quiet("ellipse-outline");
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
/** "15:10": the time of day in GMT, like the days the feed is grouped by. */
export function clockTime(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** How changes sit on the timeline: one at a time, or grouped (the Activity Log pin's steps). */
export type Entry =
  /** One change. */
  | { type: "one"; key: string; item: ActivityItem }
  /** A burst: one person's changes to one task within `BURST_MS` of each other, newest first. */
  | { type: "steps"; key: string; items: ActivityItem[] }
  /** The daily logs Cadence recorded as missed for one day. */
  | { type: "missed"; key: string; items: ActivityItem[] };

const BURST_MS = 30 * 60 * 1000;

/** The day a missed-log entry is for ("2026-11-30"), if it is one. */
function missedDate(item: ActivityItem): string | null {
  if (item.action !== "dailyLog.missed") return null;
  const date = record(item.after).date;
  return typeof date === "string" ? date : null;
}

/**
 * Groups the feed (newest first) as it reads: a burst, or one day's missed logs, is one entry.
 * `isNew` keeps what's new since you last looked apart from what isn't, so a group never sits
 * across the line between them.
 */
export function groupEntries(
  items: readonly ActivityItem[],
  isNew: (item: ActivityItem) => boolean = () => false
): Entry[] {
  const entries: Entry[] = [];
  const join = (at: number, item: ActivityItem) => {
    const entry = entries[at];
    if (entry.type === "one") {
      const type = missedDate(item) !== null ? "missed" : "steps";
      entries[at] = { type, key: entry.key, items: [entry.item, item] };
    } else entry.items.push(item);
  };
  for (const item of items) {
    const date = missedDate(item);
    if (date !== null) {
      // One run of Cadence's job can record several days, person by person, so the days
      // interleave: look back through the run for this day's entry.
      let at = entries.length - 1;
      while (at >= 0 && missedDate(newestOf(entries[at])) !== null) {
        const newest = newestOf(entries[at]);
        if (missedDate(newest) === date && isNew(newest) === isNew(item)) break;
        at -= 1;
      }
      if (at >= 0 && missedDate(newestOf(entries[at])) === date) {
        join(at, item);
        continue;
      }
    } else if (entries.length > 0 && inBurst(entries[entries.length - 1], item, isNew)) {
      join(entries.length - 1, item);
      continue;
    }
    entries.push({ type: "one", key: item._id, item });
  }
  return entries;
}

/** Whether `item` (older) carries on the burst of changes just before it. */
function inBurst(
  entry: Entry,
  item: ActivityItem,
  isNew: (item: ActivityItem) => boolean
): boolean {
  if (entry.type === "missed" || item.actor === null || item.task === null) return false;
  const newest = newestOf(entry);
  const oldest = entry.type === "one" ? entry.item : entry.items[entry.items.length - 1];
  return (
    missedDate(newest) === null &&
    newest.actor?._id === item.actor._id &&
    newest.task?._id === item.task._id &&
    isNew(newest) === isNew(item) &&
    oldest.timestamp - item.timestamp <= BURST_MS
  );
}

/** An entry's newest change (what its time, its "new" and its place by day go by). */
export function newestOf(entry: Entry): ActivityItem {
  return entry.type === "one" ? entry.item : entry.items[0];
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Today", "Yesterday", "Saturday" this week, else "Tue 10 Nov"; by GMT calendar day. */
export function dayHeading(ms: number, now: number): { label: string; date: string } {
  const days = calendarDaysBetween(ms, now);
  const date = shortDay(ms, now);
  if (days === 0) return { label: "Today", date };
  if (days === 1) return { label: "Yesterday", date };
  if (days < 7) return { label: WEEKDAYS[new Date(ms).getUTCDay()], date };
  return { label: date, date: "" };
}

/** The entries by day, in order. */
export function byDay(
  entries: readonly Entry[],
  now: number
): { key: string; label: string; date: string; entries: Entry[] }[] {
  const days: { key: string; label: string; date: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const { label, date } = dayHeading(newestOf(entry).timestamp, now);
    const last = days.at(-1);
    if (last !== undefined && last.label === label) last.entries.push(entry);
    else days.push({ key: `${label}-${date}`, label, date, entries: [entry] });
  }
  return days;
}

/** A sentence in parts: words, and the task or feature it names as a tag. */
export type Part = { text: string; tag?: "task" | "feature" };

/**
 * describeActivity's sentence with the task (or feature) it names as a tag, after the Tasktally
 * pin's "#channel" tags: "moved ", [Sign-up API], " to In progress at 40%".
 */
export function sentenceParts(what: string, item: ActivityItem): Part[] {
  const names: { name: string; tag: "task" | "feature" }[] = [];
  if (item.task !== null) names.push({ name: item.task.title, tag: "task" });
  if (item.feature !== null) names.push({ name: item.feature.title, tag: "feature" });
  for (const { name, tag } of names) {
    const at = name === "" ? -1 : what.indexOf(name);
    if (at >= 0) {
      return [
        ...(at > 0 ? [{ text: what.slice(0, at) }] : []),
        { text: name, tag },
        ...(at + name.length < what.length ? [{ text: what.slice(at + name.length) }] : []),
      ];
    }
  }
  return [{ text: what }];
}

/** "Mon 30 Nov": the day a missed-log group is for. */
export function missedDay(entry: Entry, now: number): string {
  const date = missedDate(newestOf(entry));
  const ms = date === null ? null : endOfDayGmt(date);
  return ms === null ? "a day" : shortDay(ms, now);
}

/** Whether a change is new since you last looked: someone else's, after your bookmark. */
export function isNewSince(item: ActivityItem, since: number | null, meId: string): boolean {
  return since !== null && item.timestamp > since && item.actor?._id !== meId;
}

/** "since 09:15" today, "since Mon 30 Nov, 18:40" before. */
export function sinceWords(since: number, now: number): string {
  return calendarDaysBetween(since, now) === 0
    ? clockTime(since)
    : `${shortDay(since, now)}, ${clockTime(since)}`;
}

/** What waits on you about a task, and the change that asked for it (it gets the button). */
export type Waiting = { verb: string; hint: string; action: string };

type Reviews = FunctionReturnType<typeof api.reviews.waiting>;
type Requests = FunctionReturnType<typeof api.extensions.pending>;
type Proposals = FunctionReturnType<typeof api.tasks.proposals>;

/**
 * Everything waiting on you, by task (the Tasktally pin's Accept / Reject, as one button that
 * opens the task to decide there): peer reviews you're asked for, work you verify, requests for
 * more time you decide, and (admins) proposals.
 */
export function waitingOnYou(
  reviews: Reviews,
  requests: Requests,
  proposals: Proposals | null,
  lateWindowHours: number
): Map<string, Waiting[]> {
  const byTask = new Map<string, Waiting[]>();
  const add = (taskId: string, waiting: Waiting) =>
    byTask.set(taskId, [...(byTask.get(taskId) ?? []), waiting]);
  for (const row of reviews.peerReviews) {
    add(row.task._id, {
      verb: "Review",
      hint: "You're the peer reviewer",
      action: "task.peer_review_requested",
    });
  }
  for (const row of reviews.verifications) {
    add(row.task._id, {
      verb: "Verify",
      hint: "Waiting for you to verify",
      action: "task.submitted",
    });
  }
  for (const row of requests) {
    if (!row.canDecide) continue;
    const late = isLateExtension({
      type: row.request.type,
      requestedAt: row.request.requestedAt,
      currentDeadline: row.request.currentDeadline,
      windowHours: row.request.lateWindowHours ?? lateWindowHours,
    });
    add(row.task._id, {
      verb: "Decide",
      hint: late ? "Would count as late" : "Would be on time",
      action: "extension.requested",
    });
  }
  for (const task of proposals?.proposals ?? []) {
    add(task._id, { verb: "Review", hint: "A proposal for the team", action: "task.proposed" });
  }
  return byTask;
}

/** Which change gets each button: the newest one that asked, per task and kind of decision. */
export function buttonsFor(
  items: readonly ActivityItem[],
  waiting: Map<string, Waiting[]>
): Map<string, Waiting> {
  const buttons = new Map<string, Waiting>();
  const given = new Set<string>();
  for (const item of items) {
    if (item.task === null) continue;
    for (const entry of waiting.get(item.task._id) ?? []) {
      const key = `${item.task._id}:${entry.action}`;
      if (entry.action === item.action && !given.has(key)) {
        given.add(key);
        buttons.set(item._id, entry);
      }
    }
  }
  return buttons;
}

/** What's in someone's hands now, from the Board's live tasks: the people column's second line. */
export type Load = { working: number; review: number; blocked: number };

export function loadsOf(groups: readonly BoardGroup[]): Map<string, Load> {
  const loads = new Map<string, Load>();
  for (const task of groups.flatMap((group) => group.tasks)) {
    if (task.owner === null) continue;
    const load = loads.get(task.owner._id) ?? { working: 0, review: 0, blocked: 0 };
    if (task.status === "in_progress" || task.status === "changes_requested") load.working += 1;
    else if (task.status === "in_peer_review" || task.status === "submitted") load.review += 1;
    else if (task.status === "blocked") load.blocked += 1;
    loads.set(task.owner._id, load);
  }
  return loads;
}

export function addLoads(loads: Iterable<Load>): Load {
  const total = { working: 0, review: 0, blocked: 0 };
  for (const load of loads) {
    total.working += load.working;
    total.review += load.review;
    total.blocked += load.blocked;
  }
  return total;
}

/** "2 in progress", "1 in review", "1 blocked": the parts with any, each with its dot. */
export function loadParts(load: Load | undefined): { words: string; dot: string }[] {
  if (load === undefined) return [];
  return [
    { count: load.working, words: "in progress", dot: colors.blue },
    { count: load.review, words: "in review", dot: colors.peach },
    { count: load.blocked, words: "blocked", dot: colors.orange },
  ]
    .filter((part) => part.count > 0)
    .map((part) => ({ words: `${part.count} ${part.words}`, dot: part.dot }));
}

/** Active within this long: the green dot on their avatar. */
export const HERE_MS = 15 * 60 * 1000;

/** "just now", "12 min", "5 h", "Fri", "12 Nov": how long since someone last changed something. */
export function lastActiveWords(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  const days = calendarDaysBetween(at, now);
  if (days === 0) return `${Math.floor(minutes / 60)} h`;
  if (days < 7) return WEEKDAYS[new Date(at).getUTCDay()].slice(0, 3);
  return shortDay(at, now);
}

/** The same, as a screen reader says it: "last active 12 min ago", "last active on Fri". */
export function lastActiveSpoken(at: number, now: number): string {
  const words = lastActiveWords(at, now);
  if (words === "just now") return "last active just now";
  return /^\d+ (min|h)$/.test(words) ? `last active ${words} ago` : `last active on ${words}`;
}

/** The sentence for one change, as describeActivity says it (the task named, or "it" in a burst). */
export function describe(item: ActivityItem, now: number, inBurst: boolean) {
  return describeActivity(item, { inTask: inBurst, now });
}
