import { addDays } from "@convex/lib/dates";
import type { UserSummary } from "@convex/lib/views";

import {
  markFor,
  type DayMark,
  type DayPerson,
  type LogView,
  type TeamDay,
} from "@/components/logs/log-days";

import { logMatches, mondayOf, type FeedFilter } from "./person-logs-data";

/**
 * What the website's Logs page (after the Tasktally pin) works out from the team's week: the
 * member column (who, and their Monday-to-Friday), and the feed (each day's logs, who hasn't
 * logged yet today, who missed), narrowed by the people ticked, the search, the filter and the
 * tab, with counts that follow all of them.
 */

export type LogsTab = "all" | "logged" | "open" | "missed";

export type Member = { user: UserSummary; marks: DayMark[] };

/** Everyone on Cadence some day of the week, you first, then by name, with their Mon–Fri marks. */
export function members(week: readonly TeamDay[], today: string, youId: string): Member[] {
  const byId = new Map<string, UserSummary>();
  for (const day of week) for (const person of day.people) byId.set(person.user._id, person.user);
  const weekdays = week.slice(0, 5);
  return [...byId.values()]
    .sort(
      (a, b) => Number(b._id === youId) - Number(a._id === youId) || a.name.localeCompare(b.name)
    )
    .map((user) => ({
      user,
      marks: weekdays.map((day) => {
        const entry = day.people.find((person) => person.user._id === user._id);
        // Not on the team today (deactivated): no log is due from them.
        if (entry === undefined && day.date === today) return "off";
        return markFor(day.date, today, entry);
      }),
    }));
}

export type FeedDay = {
  date: string;
  logs: DayPerson[];
  /** Today only: weekdays not written yet. */
  open: DayPerson[];
  missed: DayPerson[];
};

type Narrowing = {
  /** The people ticked, or null for everyone (anyone in that week, gone since or not). */
  chosen: ReadonlySet<string> | null;
  filter: FeedFilter;
  query: string;
  youId: string;
};

/** Whether a log passes the filter and mentions the search. */
function logShows(
  log: LogView | null,
  { filter, query }: { filter: FeedFilter; query: string }
): boolean {
  if (log === null) return false;
  return (
    (filter !== "tasks" || log.tasks.length > 0) &&
    (filter !== "edited" || (log.edits ?? 0) > 0) &&
    logMatches(log, query)
  );
}

function isSearching({ filter, query }: { filter: FeedFilter; query: string }): boolean {
  return query.trim() !== "" || filter !== "everything";
}

/**
 * The week's days for the feed, newest first (none after today): each day's logs, who hasn't
 * logged yet (today, a weekday), and who missed it, from the people ticked. Searching or
 * filtering leaves only the logs that match (a day with no log has no words to match).
 */
export function feedDays(week: readonly TeamDay[], today: string, narrowing: Narrowing): FeedDay[] {
  const searching = isSearching(narrowing);
  return [...week]
    .filter((day) => day.date <= today)
    .reverse()
    .map((day) => {
      // You first, then by name (as the member column).
      const people = day.people
        .filter((person) => narrowing.chosen === null || narrowing.chosen.has(person.user._id))
        .sort(
          (a, b) => Number(b.user._id === narrowing.youId) - Number(a.user._id === narrowing.youId)
        );
      const marks = people.map((person) => ({ person, mark: markFor(day.date, today, person) }));
      return {
        date: day.date,
        logs: people.filter((person) => logShows(person.log, narrowing)),
        open: searching ? [] : marks.filter((m) => m.mark === "open").map((m) => m.person),
        missed: searching ? [] : marks.filter((m) => m.mark === "missed").map((m) => m.person),
      };
    });
}

/**
 * One person's week for their logs page, newest first: none after today or before they joined;
 * their log (when it passes the search and filter), a missed weekday, or today still to write (a
 * weekday, while they're active). Searching or filtering leaves only the logs that match.
 */
export function personDays(
  week: { user: UserSummary; joined: string; logs: readonly LogView[]; missed: readonly string[] },
  dates: readonly string[],
  today: string,
  narrowing: { filter: FeedFilter; query: string }
): FeedDay[] {
  const searching = isSearching(narrowing);
  const { user } = week;
  return [...dates]
    .filter((date) => date <= today && date >= week.joined)
    .reverse()
    .map((date) => {
      const log = week.logs.find((entry) => entry.date === date) ?? null;
      const missed = week.missed.includes(date);
      const open = log === null && !missed && markFor(date, today, undefined) === "open";
      return {
        date,
        logs: logShows(log, narrowing) ? [{ user, log, missed: false }] : [],
        open: open && user.isActive && !searching ? [{ user, log: null, missed: false }] : [],
        missed: missed && !searching ? [{ user, log: null, missed: true }] : [],
      };
    });
}

/** How many of each the tabs show, over the same days. */
export function tabCounts(days: readonly FeedDay[]): Record<LogsTab, number> {
  const sum = (pick: (day: FeedDay) => number) => days.reduce((n, day) => n + pick(day), 0);
  const logged = sum((day) => day.logs.length);
  const open = sum((day) => day.open.length);
  const missed = sum((day) => day.missed.length);
  return { all: logged + open + missed, logged, open, missed };
}

/** The days as the tab shows them (a day left with nothing in it is dropped). */
export function forTab(days: readonly FeedDay[], tab: LogsTab): FeedDay[] {
  return days
    .map((day) => ({
      date: day.date,
      logs: tab === "all" || tab === "logged" ? day.logs : [],
      open: tab === "all" || tab === "open" ? day.open : [],
      missed: tab === "all" || tab === "missed" ? day.missed : [],
    }))
    .filter((day) => day.logs.length + day.open.length + day.missed.length > 0);
}

/** What the feed says when the tab shows nothing. */
export function emptyWords({
  tab,
  filter,
  query,
  emptyWeek = false,
}: {
  tab: LogsTab;
  filter: FeedFilter;
  query: string;
  /** Nobody was on Cadence that week (the Logs page). */
  emptyWeek?: boolean;
}): string {
  const searching = isSearching({ filter, query });
  if (searching && (tab === "open" || tab === "missed")) {
    return "Search and Filter look through logs only: see All or Logged.";
  }
  if (query.trim() !== "") return `Nothing matches “${query.trim()}” this week.`;
  if (emptyWeek) return "Nobody was on Cadence yet that week.";
  if (filter !== "everything") return "No logs like that this week.";
  return "Nothing here this week.";
}

/** A date in the week before (or after) the one holding `date`. */
export function shiftWeek(date: string, by: number): string {
  return addDays(mondayOf(date), by * 7) ?? date;
}
