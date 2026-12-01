import type { FunctionReturnType } from "convex/server";

import type { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { formatDeadline, shortDay } from "@convex/lib/dates";
import { isLateExtension } from "@convex/lib/lateRule";
import type { FeatureStatus, LiveTaskStatus } from "@convex/lib/validators";
import type { UserSummary } from "@convex/lib/views";

import {
  featureProgress,
  type BoardGroup,
  type FeatureProgress,
} from "@/components/board/board-stats";
import { colors } from "@/components/ui/theme";
import { EXTENSION_TYPE_LABELS, TASK_KIND_LABELS, TASK_PRIORITY_LABELS } from "@/constants/labels";

/*
 The website's Admin page, worked out from its data (no React here): one queue of everything
 waiting for the admin (tasks to verify, requests for more time, proposals), oldest first; where
 the team's work stands; the features by stage; and which are going live.
*/

type Reviews = FunctionReturnType<typeof api.reviews.waiting>;
type Requests = FunctionReturnType<typeof api.extensions.pending>;
type Proposals = FunctionReturnType<typeof api.tasks.proposals>;

export type QueueKind = "verification" | "extension" | "proposal";

/** The queue's kinds: their chip's words and dot, the card's verb and icon. */
export const QUEUE_KINDS: Record<
  QueueKind,
  {
    label: string;
    verb: string;
    dot: string;
    icon: "checkmark-done-outline" | "time-outline" | "bulb-outline";
  }
> = {
  verification: {
    label: "To verify",
    verb: "Verify",
    dot: colors.orange,
    icon: "checkmark-done-outline",
  },
  extension: { label: "More time", verb: "Decide", dot: colors.yellow, icon: "time-outline" },
  proposal: { label: "Proposals", verb: "Review", dot: colors.lavender, icon: "bulb-outline" },
};

/** One thing waiting for the admin's decision. */
export type QueueItem = {
  key: string;
  kind: QueueKind;
  taskId: string;
  title: string;
  /** Who asked: who submitted it, asked for more time, or proposed it. */
  person: UserSummary | null;
  /** When they asked. */
  since: number;
  /** The line under the title: the feature, the dates asked for, or the task's type. */
  detail: string;
  /** The card's status pill. */
  status: { label: string; dot: string };
};

/**
 * Everything waiting for the admin, longest waiting first: tasks they can verify, requests for
 * more time that are theirs to decide, and the team's proposals.
 */
export function queueItems(
  reviews: Reviews,
  requests: Requests,
  proposals: Proposals,
  now: number,
  /** Team rules' late window, for a request saved without its own. */
  lateWindowHours: number
): QueueItem[] {
  const featureTitle = new Map(proposals.features.map((f) => [f._id as string, f.title]));
  const items: QueueItem[] = [
    ...reviews.verifications.map((item): QueueItem => ({
      key: item.review._id,
      kind: "verification",
      taskId: item.task._id,
      title: item.task.title,
      person: item.review.submitter,
      since: item.review._creationTime,
      detail: item.feature?.title ?? "",
      status: { label: "To verify", dot: colors.orange },
    })),
    ...requests
      .filter((item) => item.canDecide)
      .map((item): QueueItem => {
        const { request } = item;
        const late = isLateExtension({
          type: request.type,
          requestedAt: request.requestedAt,
          currentDeadline: request.currentDeadline,
          windowHours: request.lateWindowHours ?? lateWindowHours,
        });
        return {
          key: request._id,
          kind: "extension",
          taskId: item.task._id,
          title: item.task.title,
          person: request.requester,
          since: request.requestedAt,
          detail: `${formatDeadline(request.currentDeadline, now)} → ${shortDay(request.requestedDeadline, now)} · ${EXTENSION_TYPE_LABELS[request.type].toLowerCase()}`,
          status: late
            ? // Approving it would count as late (the late rule); short, to fit the card's foot.
              { label: "Would be late", dot: colors.red }
            : { label: "On time", dot: colors.green },
        };
      }),
    ...proposals.proposals.map((task): QueueItem => ({
      key: task._id,
      kind: "proposal",
      taskId: task._id,
      title: task.title,
      person: task.proposer,
      since: task._creationTime,
      detail: [
        featureTitle.get(task.featureId),
        TASK_KIND_LABELS[task.kind],
        TASK_PRIORITY_LABELS[task.priority],
      ]
        .filter((part) => part !== undefined)
        .join(" · "),
      status: { label: "Proposal", dot: colors.lavender },
    })),
  ];
  return items.sort((a, b) => a.since - b.since);
}

/** How many of each kind are waiting. */
export function queueCounts(items: readonly QueueItem[]): Record<QueueKind, number> {
  const counts: Record<QueueKind, number> = { verification: 0, extension: 0, proposal: 0 };
  for (const item of items) counts[item.kind]++;
  return counts;
}

/** A band of "Work in flight": tasks at these statuses. */
export type FlightBand = {
  key: "todo" | "working" | "review" | "blocked" | "verified";
  label: string;
  statuses: readonly LiveTaskStatus[];
};

export const FLIGHT_BANDS: readonly FlightBand[] = [
  { key: "todo", label: "To do", statuses: ["todo"] },
  { key: "working", label: "In progress", statuses: ["in_progress", "changes_requested"] },
  { key: "review", label: "In review", statuses: ["in_peer_review", "submitted"] },
  { key: "blocked", label: "Blocked", statuses: ["blocked"] },
  { key: "verified", label: "Verified", statuses: ["verified"] },
];

/** How many of the unshipped features' tasks are in each band (bands with none left out). */
export function workInFlight(groups: readonly BoardGroup[]): {
  bands: { band: FlightBand; count: number }[];
  total: number;
  features: number;
} {
  const tasks = groups.flatMap((group) => group.tasks);
  const bands = FLIGHT_BANDS.map((band) => ({
    band,
    count: tasks.filter((task) => (band.statuses as readonly string[]).includes(task.status))
      .length,
  })).filter((entry) => entry.count > 0);
  return {
    bands,
    total: bands.reduce((sum, entry) => sum + entry.count, 0),
    // Features with tasks (one with none yet has no work in flight).
    features: groups.filter((group) => group.tasks.length > 0).length,
  };
}

export const STAGE_ORDER: readonly FeatureStatus[] = [
  "planned",
  "in_progress",
  "internal_testing",
  "shipped",
];

/** A feature on the stage list: its progress and who's on it, when it's still in the works. */
export type StageFeature = {
  feature: Doc<"features">;
  /** Undefined for a shipped feature (the board only carries unshipped ones). */
  progress?: FeatureProgress;
  group?: BoardGroup;
};

/** Every feature by stage, each stage soonest deadline first (shipped: latest first). */
export function featuresByStage(
  features: readonly Doc<"features">[],
  groups: readonly BoardGroup[]
): Record<FeatureStatus, StageFeature[]> {
  const byId = new Map(groups.map((group) => [group.feature._id as string, group]));
  const stages: Record<FeatureStatus, StageFeature[]> = {
    planned: [],
    in_progress: [],
    internal_testing: [],
    shipped: [],
  };
  for (const feature of features) {
    const group = byId.get(feature._id);
    stages[feature.status].push({
      feature,
      group,
      progress: group !== undefined ? featureProgress(group.tasks) : undefined,
    });
  }
  for (const stage of STAGE_ORDER) {
    stages[stage].sort((a, b) =>
      stage === "shipped"
        ? b.feature.deadline - a.feature.deadline
        : a.feature.deadline - b.feature.deadline
    );
  }
  return stages;
}

/** A feature on its way to going live. */
export type GoingLive = { group: BoardGroup; progress: FeatureProgress; ready: boolean };

/**
 * The unshipped features, closest to going live first: those ready (Internal testing: every task
 * verified) first, then by the share of tasks verified, then by deadline.
 */
export function goingLive(groups: readonly BoardGroup[]): GoingLive[] {
  return groups
    .map((group) => ({
      group,
      progress: featureProgress(group.tasks),
      ready: group.feature.status === "internal_testing",
    }))
    .sort((a, b) => {
      if (a.ready !== b.ready) return a.ready ? -1 : 1;
      const share = (p: FeatureProgress) => (p.total === 0 ? 0 : p.verified / p.total);
      const diff = share(b.progress) - share(a.progress);
      return diff !== 0 ? diff : a.group.feature.deadline - b.group.feature.deadline;
    });
}
