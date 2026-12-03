import { addDays } from "@convex/lib/dates";

import { weekDates, weekRange, type LogView } from "@/components/logs/log-days";

/**
 * The website's Logs pages' week and search helpers: a week's Monday and its names, and whether a
 * log mentions what was searched for.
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
