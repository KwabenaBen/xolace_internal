import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { formatDeadline } from "./dates";

/**
 * Pushes (Phase 7): a banner on a person's phone for the moments the team chose (CLAUDE.md →
 * Phase 7 decisions). A mutation queues them with `queuePush` once its change is made; an action
 * (convex/push.ts → send) delivers them through Expo's push service after the mutation commits,
 * so a change that fails sends nothing. Only active people with a phone registered get one, and
 * never the person who caused it.
 */

export type PushMessage = {
  title: string;
  body: string;
  /** Where tapping it goes in the app, e.g. "/tasks/<id>". */
  url?: string;
};

/** Expo push tokens look like ExponentPushToken[xxxx] (or ExpoPushToken[xxxx]). */
export function isExpoPushToken(token: string): boolean {
  return token.length <= 200 && /^Expo(nent)?PushToken\[[^\]\s]+\]$/.test(token);
}

/** Queues `message` for each recipient (duplicates, undefined and `except` left out). */
export async function queuePush(
  ctx: MutationCtx,
  recipients: Iterable<Id<"users"> | Doc<"users"> | undefined | null>,
  message: PushMessage,
  { except }: { except?: Id<"users"> } = {}
): Promise<void> {
  const ids = new Set<Id<"users">>();
  for (const recipient of recipients) {
    if (recipient === undefined || recipient === null) continue;
    const id = typeof recipient === "string" ? recipient : recipient._id;
    if (id !== except) ids.add(id);
  }
  const messages = [];
  for (const id of ids) {
    const user = await ctx.db.get("users", id);
    if (user === null || !user.isActive || user.pushToken === undefined) continue;
    messages.push({ to: user.pushToken, ...message });
  }
  if (messages.length === 0) return;
  await ctx.scheduler.runAfter(0, internal.push.send, { messages });
}

/** "Payments API spike" → at most `max` characters, for a push's short lines. */
export function clip(text: string, max = 80): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1)}…`;
}

/** The first name, for "Kofi asked…". */
export function firstName(user: { name: string } | null | undefined, fallback = "Someone"): string {
  const name = user?.name.trim() ?? "";
  return name === "" ? fallback : (name.split(/\s+/)[0] ?? fallback);
}

/** The app route that opens a task. */
export function taskUrl(taskId: Id<"tasks">): string {
  return `/tasks/${taskId}`;
}

/**
 * A task's new people: its owner ("New task for you") and its peer reviewer ("You're reviewing a
 * task"), when a task is created or approved, or an edit gives it someone new. Not the admin who
 * did it. Each is sent only for who is new (`was` holds who it had before, if anyone).
 */
export async function pushNewPeople(
  ctx: MutationCtx,
  task: Pick<Doc<"tasks">, "_id" | "title" | "deadline" | "ownerId" | "peerReviewerId">,
  { actorId, was }: { actorId: Id<"users">; was?: Pick<Doc<"tasks">, "ownerId" | "peerReviewerId"> }
): Promise<void> {
  const url = taskUrl(task._id);
  if (task.ownerId !== undefined && task.ownerId !== was?.ownerId) {
    await queuePush(
      ctx,
      [task.ownerId],
      {
        title: "New task for you",
        body: `${clip(task.title)}${task.deadline !== undefined ? ` · due ${formatDeadline(task.deadline)}` : ""}`,
        url,
      },
      { except: actorId }
    );
  }
  if (task.peerReviewerId !== undefined && task.peerReviewerId !== was?.peerReviewerId) {
    const owner = task.ownerId !== undefined ? await ctx.db.get("users", task.ownerId) : null;
    await queuePush(
      ctx,
      [task.peerReviewerId],
      {
        title: "You're reviewing a task",
        body: `${clip(task.title)}: you'll review ${firstName(owner, "the owner")}'s code before it's submitted.`,
        url,
      },
      { except: actorId }
    );
  }
}
