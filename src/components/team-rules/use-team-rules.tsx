import { useQuery } from "convex/react";
import { useState, type JSX } from "react";

import { api } from "@convex/_generated/api";

import { LateWindowSheet, ReviewerSheet, TimeRuleSheet } from "@/components/team-rules/rule-sheets";
import {
  firstName,
  reviewerOf,
  ruleValue,
  timeValue,
  zoneLabel,
  type Reviewer,
  type TimeKey,
} from "@/components/team-rules/rules";
import { useSignedInUser } from "@/lib/use-current-user";

export type RuleEditing = TimeKey | "reviewer" | "lateWindow";

/** What's worth knowing about the reviewer as it stands (nothing when all is well). */
export function reviewerWarning(reviewer: Reviewer): string | undefined {
  switch (reviewer.kind) {
    case "none":
      return "Nobody is chosen yet. Until someone is, the admins decide for each other.";
    case "invited":
      return reviewer.email !== ""
        ? `${reviewer.email} hasn't joined yet. Until they do, the admins decide for each other.`
        : "They haven't joined yet. Until they do, the admins decide for each other.";
    case "person": {
      const first = firstName(reviewer.person.name);
      if (!reviewer.person.isActive) {
        return `${first} has been deactivated. Until someone else is chosen, the admins decide for each other.`;
      }
      if (reviewer.person.role === "admin") {
        return `${first} is an admin too: for ${first}'s own tasks, the other admins decide instead.`;
      }
      return undefined;
    }
  }
}

/**
 * The team's rules and the sheet that changes one, for the phone's Team rules, the website's,
 * and the website's Reminders: the rules as they stand, the admin task reviewer in words, and
 * `edit` (admins only: everyone else gets undefined, so nothing offers to change a rule). The
 * server checks the change too (convex/settings.ts).
 */
export function useTeamRules() {
  const me = useSignedInUser();
  const isAdmin = me.role === "admin";
  const rules = useQuery(api.settings.list);
  const people = useQuery(api.users.list);
  const [editing, setEditing] = useState<RuleEditing | null>(null);

  const loaded = rules !== undefined && people !== undefined;
  const reviewer = reviewerOf(ruleValue(rules, "adminTaskReviewer"), people ?? []);
  const zone = zoneLabel(ruleValue(rules, "timeZone"));
  const lateValue = ruleValue(rules, "extensionLateWindowHours");
  const lateHours = typeof lateValue === "number" ? lateValue : 24;
  const reviewerName =
    reviewer.kind === "person"
      ? reviewer.person.name
      : reviewer.kind === "invited"
        ? reviewer.email !== ""
          ? reviewer.email
          : "Someone invited"
        : "Not chosen";
  const reviewerLine =
    reviewer.kind === "person"
      ? `${reviewer.person.title}${reviewer.person._id === me._id ? " · you" : ""}`
      : reviewer.kind === "invited"
        ? "Invited"
        : isAdmin
          ? "Tap to choose someone"
          : "An admin chooses who";

  const edit = (what: RuleEditing) => (isAdmin && loaded ? () => setEditing(what) : undefined);

  const overlay: JSX.Element | null =
    !loaded || editing === null ? null : editing === "reviewer" ? (
      <ReviewerSheet
        current={reviewer}
        people={people}
        myId={me._id}
        onClose={() => setEditing(null)}
      />
    ) : editing === "lateWindow" ? (
      <LateWindowSheet value={lateHours} onClose={() => setEditing(null)} />
    ) : (
      <TimeRuleSheet
        settingKey={editing}
        value={timeValue(rules, editing)}
        zone={zone}
        onClose={() => setEditing(null)}
      />
    );

  return {
    me,
    isAdmin,
    loaded,
    rules,
    reviewer,
    reviewerName,
    reviewerLine,
    warning: reviewerWarning(reviewer),
    zone,
    lateHours,
    edit,
    overlay,
  };
}
