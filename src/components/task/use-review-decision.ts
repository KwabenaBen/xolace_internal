import { useMutation } from "convex/react";
import { useState } from "react";
import { Linking } from "react-native";

import { api } from "@convex/_generated/api";
import { isOwnerWorking } from "@convex/lib/validators";
import type { TaskView } from "@convex/lib/views";

import { useToast } from "@/components/ui/toast";
import { getErrorMessage } from "@/lib/errors";
import { useAnnounce } from "@/lib/use-announce";

import type { TaskReviews } from "./use-task-state";
import { waitingToVerify } from "./verifiers";

/**
 * A task's review, the logic both cards share (the phone's sticker card, review-panel.tsx, and the
 * website's card, web/task/review-card.tsx), so they can't drift apart: which outcome still
 * matters when nothing is waiting, and the decision on the request that is.
 */

export type Review = TaskReviews["history"][number];

/**
 * What a review card shows with nothing waiting: the last outcome that still matters. Once
 * verified, who verified it; the changes asked for (until the owner sends it again, whatever
 * updates they post); or the code approved and ready to submit. Null when there's nothing to show.
 * `next` says what happens next, to the owner ("submit it") or about them ("Kofi submits it").
 */
export type ReviewOutcome =
  | { kind: "verified"; review: Review }
  | { kind: "changes"; review: Review; next: string }
  | { kind: "approved"; review: Review; next: string };

export function reviewOutcome(
  task: TaskView,
  reviews: TaskReviews,
  isOwner: boolean
): ReviewOutcome | null {
  if (reviews.pending !== null) return null;
  const ownerName = task.owner?.name.split(" ")[0] ?? "The owner";
  const last = reviews.history.find((row) => row.decision !== undefined);
  if (last === undefined) return null;
  if (task.status === "verified") {
    return last.stage === "verification" && last.decision === "approved"
      ? { kind: "verified", review: last }
      : null;
  }
  if (last.decision === "changes_requested" && isOwnerWorking(task.status)) {
    const next = reviews.needsPeerReview
      ? "it goes through peer review again"
      : isOwner
        ? "fix it, then submit it again"
        : `${ownerName} fixes it, then submits it again`;
    return { kind: "changes", review: last, next };
  }
  if (
    task.kind === "code" &&
    !reviews.needsPeerReview &&
    last.stage === "peer_review" &&
    last.decision === "approved"
  ) {
    return {
      kind: "approved",
      review: last,
      next: isOwner
        ? "Next: submit it for verification."
        : `Next: ${ownerName} submits it for verification.`,
    };
  }
  return null;
}

/**
 * The acceptance criteria as they were when a review ticked them (the plan can change once it's
 * sent back); older rows without them are read against today's, only while the count matches.
 */
export function reviewedCriteria(task: TaskView, review: Review): string[] {
  return (
    review.criteria ??
    (task.acceptanceCriteria.length === review.criteriaMet?.length ? task.acceptanceCriteria : [])
  );
}

/** The criteria a review found not met yet (the changes asked for). */
export function missedCriteria(task: TaskView, review: Review): string[] {
  return reviewedCriteria(task, review).filter((_, i) => review.criteriaMet?.[i] === false);
}

/**
 * A proof link in two parts: the site, shown in full and bold first, then the rest, so a long
 * path can't push the real site out of sight (e.g. github.com.something-long.evil.example). Plain
 * parsing: React Native's URL doesn't do hosts.
 */
export function proofParts(url: string): { host: string; rest: string } {
  const parts = /^https?:\/\/([^/?#]+)(.*)$/i.exec(url);
  return {
    host: parts?.[1] ?? url,
    rest: parts === null || parts[2] === "/" ? "" : parts[2],
  };
}

/**
 * Opens a proof link in the browser. The server only stores plain http(s) links (cleanProofUrl);
 * anything else (a row edited by hand) isn't opened.
 */
export function openProof(url: string): void {
  if (!/^https?:\/\//i.test(url)) return;
  Linking.openURL(url).catch(() => undefined);
}

/**
 * The request waiting for a decision, and the decision for whoever makes it: the peer reviewer
 * approves the code or sends it back with comments; a verifier ticks each acceptance criterion,
 * then verifies it or asks for changes. The owner (or an admin) can take it back, after a
 * confirm. Key the card by the pending request's id, so a new one starts clean.
 */
export function useReviewDecision({
  task,
  reviews,
  pending,
  isOwner,
}: {
  task: TaskView;
  reviews: TaskReviews;
  pending: Review;
  /** The signed-in user owns the task. */
  isOwner: boolean;
}) {
  const decidePeerReview = useMutation(api.reviews.decidePeerReview);
  const verify = useMutation(api.reviews.verify);
  const withdraw = useMutation(api.reviews.withdraw);
  const toast = useToast();
  const [mode, setMode] = useState<"approve" | "changes" | null>(null);
  // Taking it back asks first: the reviewer loses the request, and take-backs are limited.
  const [confirmingTakeBack, setConfirmingTakeBack] = useState(false);
  const [note, setNote] = useState("");
  const [ticks, setTicks] = useState<boolean[]>(() => task.acceptanceCriteria.map(() => false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnounce(error);

  const peer = pending.stage === "peer_review";
  const who = pending.submitter?.name.split(" ")[0] ?? "The owner";
  const reviewerName = task.peerReviewer?.name;
  const canDecide = peer ? reviews.canDecidePeerReview : reviews.canVerify;
  const allTicked = ticks.every(Boolean);
  // Nobody can decide a peer review whose reviewer has left; the owner's way out is Take it back.
  const reviewerGone = peer && task.peerReviewer?.isActive === false;
  const title = canDecide
    ? peer
      ? "Yours to review"
      : "Yours to verify"
    : peer
      ? reviewerName !== undefined
        ? `Waiting on ${reviewerName.split(" ")[0]}`
        : "Waiting for its peer reviewer"
      : "Waiting to be verified";
  const gone = `${reviewerName ?? "The peer reviewer"} has been deactivated, so nobody can review it.`;
  const waitingLine = reviewerGone
    ? isOwner
      ? `${gone} Take it back, then ask an admin to choose another peer reviewer.`
      : reviews.canWithdraw
        ? `${gone} Take it back, then choose another peer reviewer (Edit task).`
        : `${gone} ${who} or an admin can take it back.`
    : peer
      ? `Waiting for ${reviewerName ?? "the peer reviewer"} to review the code.`
      : waitingToVerify(reviews.verifier);

  async function run(work: () => Promise<unknown>, done: string) {
    setError(null);
    setBusy(true);
    try {
      await work();
      toast(done);
      setMode(null);
      setNote("");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  /** Approves (the code, or verifies it) or sends it back; sending back needs a note. */
  function send(approve: boolean) {
    if (!approve && note.trim() === "") {
      setError(`Say what needs changing, so ${who} knows.`);
      return;
    }
    if (peer) {
      void run(
        () =>
          decidePeerReview({
            taskId: task._id,
            decision: approve ? "approved" : "changes_requested",
            note,
          }),
        approve ? "Code approved" : "Sent back with comments"
      );
      return;
    }
    if (approve && !allTicked) {
      setError("Tick every acceptance criterion to verify it, or ask for changes.");
      return;
    }
    void run(
      () =>
        verify({
          taskId: task._id,
          decision: approve ? "approved" : "changes_requested",
          criteriaMet: ticks,
          note,
        }),
      approve ? "Task verified" : "Changes asked for"
    );
  }

  return {
    peer,
    who,
    reviewerName,
    canDecide,
    canWithdraw: reviews.canWithdraw,
    title,
    waitingLine,
    mode,
    setMode,
    confirmingTakeBack,
    setConfirmingTakeBack,
    note,
    setNote,
    ticks,
    allTicked,
    toggleTick: (index: number) => setTicks((t) => t.map((on, i) => (i === index ? !on : on))),
    busy,
    error,
    send,
    takeBack: () => void run(() => withdraw({ taskId: task._id }), "Taken back"),
    /** Closes the note without sending, clearing what was typed. */
    cancel: () => {
      setMode(null);
      setNote("");
      setError(null);
    },
  };
}
