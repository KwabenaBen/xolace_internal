import { addDays, isWeekendDate } from "@convex/lib/dates";

import { weekDates, weekRange, type LogView } from "@/components/logs/log-days";
import type { HistoryEntry } from "@/components/logs/use-history";

/**
 * What the website's page of one person's daily logs works out from their history: what the
 * search and the filter let through, and the side card's list of weeks.
 */

export type FeedFilter = "everything" | "tasks" | "edited";

/** The Monday of the week that holds `date`. */
export function mondayOf(date: string): string {
  return weekDates(date)[0];
}

/** "This week", "Last week", or "16 – 22 Nov". */
export function weekTitle(monday: string, today: string): string {
  if (monday === mondayOf(today)) return "This week";
  if (monday === mondayOf(addDays(today, -7) ?? today)) return "Last week";
  return weekRange(weekDates(monday));
}

/** "30 Nov – 6 Dec" for a week (under "This week" and "Last week"). */
export function weekSpan(monday: string): string {
  return weekRange(weekDates(monday));
}

/** Whether a log mentions `query` (what they did, next, what blocks them, its tasks' titles). */
export function logMatches(log: LogView, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return [log.done, log.next ?? "", log.blockers ?? "", ...log.tasks.map((task) => task.title)]
    .join("\n")
    .toLowerCase()
    .includes(needle);
}

/**
 * Whether an entry shows under the search and the filter: a log when it matches both; a missed
 * weekday only when neither is in use (it has no words to match).
 */
export function entryShows(
  entry: HistoryEntry,
  { filter, query }: { filter: FeedFilter; query: string }
): boolean {
  if (entry.log === null) return filter === "everything" && query.trim() === "";
  return (
    (filter !== "tasks" || entry.log.tasks.length > 0) &&
    (filter !== "edited" || (entry.log.edits ?? 0) > 0) &&
    logMatches(entry.log, query)
  );
}

/**
 * The side card's weeks: each week that has something in it (a log or a missed weekday, or today
 * still open), newest first, with how many of its weekdays were logged out of those due (logged,
 * missed, or today still open: never a day before they joined or one they were away for).
 */
export function weekList(
  entries: readonly HistoryEntry[],
  openToday: string | null
): { monday: string; logged: number; due: number }[] {
  const weeks = new Map<string, { monday: string; logged: number; due: number }>();
  const week = (date: string) => {
    const monday = mondayOf(date);
    let found = weeks.get(monday);
    if (found === undefined) {
      found = { monday, logged: 0, due: 0 };
      weeks.set(monday, found);
    }
    return found;
  };
  if (openToday !== null) week(openToday).due += 1;
  for (const entry of entries) {
    if (isWeekendDate(entry.date)) continue;
    if (entry.log !== null) {
      week(entry.date).logged += 1;
      week(entry.date).due += 1;
    } else if (entry.missed) {
      week(entry.date).due += 1;
    }
  }
  return [...weeks.values()].sort((a, b) => (a.monday < b.monday ? 1 : -1));
}
