import { v, type Infer } from "convex/values";

import type { ActivityEntityType } from "./validators";

/**
 * The Activity page's tabs (the website's): each change belongs to one kind, by what it's about.
 * Work is a task's or feature's progress and plans (requests for more time included); reviews are
 * peer reviews, verification and proposals being decided; the rest are comments, daily logs and
 * the team itself (people, invites, team rules). Shared with the app.
 */
export const activityKindValidator = v.union(
  v.literal("work"),
  v.literal("reviews"),
  v.literal("comments"),
  v.literal("logs"),
  v.literal("team")
);
export type ActivityKind = Infer<typeof activityKindValidator>;

/** Which entity types each kind covers (proposals are the exception: see PROPOSAL_ACTIONS). */
export const KIND_ENTITY_TYPES: Record<ActivityKind, readonly ActivityEntityType[]> = {
  work: ["task", "feature", "extensionRequest"],
  reviews: ["verification"],
  comments: ["comment"],
  logs: ["dailyLog"],
  team: ["user", "invite", "setting"],
};

/** Task entries that are reviews rather than work: a proposal, and an admin deciding it. */
export const PROPOSAL_ACTIONS = [
  "task.proposed",
  "task.proposal_approved",
  "task.proposal_declined",
] as const;

/** The kind of one entry (what `activity.feed`'s `kind` filter keeps, in plain code). */
export function activityKindOf(entry: {
  entityType: ActivityEntityType;
  action: string;
}): ActivityKind {
  if ((PROPOSAL_ACTIONS as readonly string[]).includes(entry.action)) return "reviews";
  for (const [kind, types] of Object.entries(KIND_ENTITY_TYPES) as [
    ActivityKind,
    readonly ActivityEntityType[],
  ][]) {
    if (types.includes(entry.entityType)) return kind;
  }
  return "work";
}
