import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { isAdmin } from "./lib/auth";
import { addDays, isWeekendDate, toDateOnly } from "./lib/dates";
import { loadDeciders } from "./lib/extensions";
import { queuePush } from "./lib/push";
import { getSettingValue } from "./lib/settings";
import { isOwnerWorking } from "./lib/validators";

/**
 * The morning digest and the evening log reminder (Phase 7), sent by one hourly job at the hours
 * set in Team rules (whole hours, team time = GMT). The digest goes to everyone with a phone and
 * something to say: their tasks due in the next 48 hours and their overdue ones (only those still
 * in their hands), everything waiting on them (peer reviews, tasks to verify, requests for more
 * time they decide, and proposals for admins), and whether their last weekday's log is missing
 * (Monday checks Friday). The reminder goes on weekdays to anyone whose log for today isn't in.
 * Neither changes data, so neither writes an activity entry.
 */

const HOUR_MS = 60 * 60 * 1000;
const DIGEST_WINDOW_MS = 48 * HOUR_MS;

/** "08:00" → 8; null for anything else. */
function hourOf(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):\d\d$/.exec(value);
  return match === null ? null : Number(match[1]);
}

/** The weekday before `date` (Monday → Friday). */
export function lastWeekday(date: string): string | null {
  let day = addDays(date, -1);
  while (day !== null && isWeekendDate(day)) day = addDays(day, -1);
  return day;
}

/** "Fri", "Thu"… for a "YYYY-MM-DD" date. */
function weekdayName(date: string): string {
  return (
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${date}T00:00:00Z`).getUTCDay()] ??
    ""
  );
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

async function people(ctx: MutationCtx): Promise<Doc<"users">[]> {
  return (
    await ctx.db
      .query("users")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .take(500)
  ).filter((u) => u.pushToken !== undefined);
}

async function hasLog(ctx: MutationCtx, user: Doc<"users">, date: string): Promise<boolean> {
  const log = await ctx.db
    .query("dailyLogs")
    .withIndex("by_userId_and_date", (q) => q.eq("userId", user._id).eq("date", date))
    .first();
  return log !== null;
}

/** The digest's lines for one person, or [] when there's nothing to say. */
async function digestLines(
  ctx: MutationCtx,
  user: Doc<"users">,
  now: number,
  waiting: {
    submitted: Doc<"tasks">[];
    requests: { task: Doc<"tasks"> }[];
    proposals: number;
    deciders: Awaited<ReturnType<typeof loadDeciders>>;
  }
): Promise<string[]> {
  const lines: string[] = [];
  const owned = await ctx.db
    .query("tasks")
    .withIndex("by_ownerId_and_deadline", (q) =>
      q.eq("ownerId", user._id).lte("deadline", now + DIGEST_WINDOW_MS)
    )
    .take(200);
  const mine = owned.filter((t) => isOwnerWorking(t.status) && t.deadline !== undefined);
  const overdue = mine.filter((t) => t.deadline! < now).length;
  const dueSoon = mine.length - overdue;
  if (dueSoon > 0) lines.push(`${plural(dueSoon, "task")} due in the next 48 hours`);
  if (overdue > 0) lines.push(`${overdue} overdue`);

  const reviews = await ctx.db
    .query("tasks")
    .withIndex("by_peerReviewerId_and_status", (q) =>
      q.eq("peerReviewerId", user._id).eq("status", "in_peer_review")
    )
    .take(100);
  let toVerify = 0;
  for (const task of waiting.submitted) {
    if (await waiting.deciders.canDecide(user, task)) toVerify++;
  }
  let requests = 0;
  for (const { task } of waiting.requests) {
    if (await waiting.deciders.canDecide(user, task)) requests++;
  }
  const waitingParts = [
    reviews.length + toVerify > 0 ? plural(reviews.length + toVerify, "review") : null,
    requests > 0 ? plural(requests, "request") : null,
    isAdmin(user) && waiting.proposals > 0 ? plural(waiting.proposals, "proposal") : null,
  ].filter((part) => part !== null);
  if (waitingParts.length > 0) lines.push(`waiting on you: ${waitingParts.join(", ")}`);

  // On weekdays: the last weekday's log, from the day after they joined (their join day never
  // counts).
  const today = toDateOnly(now);
  const day = isWeekendDate(today) ? null : lastWeekday(today);
  if (day !== null && day > toDateOnly(user._creationTime) && !(await hasLog(ctx, user, day))) {
    lines.push(`${weekdayName(day) === "Fri" ? "Friday's" : "yesterday's"} log is missing`);
  }
  return lines;
}

/** Hourly (crons.ts): the digest at its hour, the weekday reminder at its. */
export const hourly = internalMutation({
  args: {},
  returns: v.object({ digests: v.number(), reminders: v.number() }),
  handler: async (ctx) => {
    const now = Date.now();
    const hour = new Date(now).getUTCHours();
    const today = toDateOnly(now);
    let digests = 0;
    let reminders = 0;

    if (hourOf(await getSettingValue(ctx, "morningDigestTime")) === hour) {
      const waiting = {
        submitted: await ctx.db
          .query("tasks")
          .withIndex("by_status_and_deadline", (q) => q.eq("status", "submitted"))
          .take(200),
        requests: [] as { task: Doc<"tasks"> }[],
        proposals: (
          await ctx.db
            .query("tasks")
            .withIndex("by_status_and_deadline", (q) => q.eq("status", "proposed"))
            .take(200)
        ).length,
        deciders: await loadDeciders(ctx),
      };
      for (const request of await ctx.db
        .query("extensionRequests")
        .withIndex("by_status", (q) => q.eq("status", "pending"))
        .take(200)) {
        const task = await ctx.db.get("tasks", request.taskId);
        if (task !== null) waiting.requests.push({ task });
      }
      for (const user of await people(ctx)) {
        const lines = await digestLines(ctx, user, now, waiting);
        if (lines.length === 0) continue;
        const body = lines.join(" · ");
        await queuePush(ctx, [user], {
          title: "Your day on Cadence",
          body: body.charAt(0).toUpperCase() + body.slice(1),
          url: "/my-tasks",
        });
        digests++;
      }
    }

    if (
      hourOf(await getSettingValue(ctx, "dailyLogReminderTime")) === hour &&
      !isWeekendDate(today)
    ) {
      for (const user of await people(ctx)) {
        // Not on the day they joined (it never counts), nor once today's log is in.
        if (toDateOnly(user._creationTime) >= today || (await hasLog(ctx, user, today))) continue;
        await queuePush(ctx, [user], {
          title: "Daily log",
          body: "Your log for today isn't in yet. It locks at midnight.",
          url: "/logs/write",
        });
        reminders++;
      }
    }
    return { digests, reminders };
  },
});
