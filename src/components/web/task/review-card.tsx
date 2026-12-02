import { useState, type JSX } from "react";
import { Text, View } from "react-native";

import { REVIEW_LIMITS } from "@convex/lib/constants";
import { shortDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import {
  reviewedCriteria,
  reviewOutcome,
  useReviewDecision,
  type Review,
  type ReviewOutcome,
} from "@/components/task/use-review-decision";
import type { TaskReviews } from "@/components/task/use-task-state";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { webType } from "../web-theme";

import {
  ButtonPair,
  CardHead,
  CriteriaProgress,
  CriteriaRows,
  Divided,
  ErrorLine,
  Hint,
  NoteField,
  PersonTag,
  ProofChip,
  QuoteBox,
  TaskCard,
  WideButton,
} from "./card-parts";

/**
 * A task's review on the website's task panel, after the Task Management pin's "Main Task" card:
 * the request waiting for a decision (sky for a peer review, lavender for verification) with its
 * note and proof, the acceptance criteria the verifier ticks (a bar fills as they go), who's on
 * it, and GetDone's full-width buttons for whoever decides; the owner can take it back. With
 * nothing waiting, the last outcome that still matters: the changes asked for, the code approved
 * (with the owner's Submit button), or, once verified, who verified it and the proof accepted.
 * The phone's sticker card (task/review-panel.tsx) shares the logic (use-review-decision.ts).
 * Null when there's nothing to show.
 */
export function WebReviewCard({
  task,
  reviews,
  now,
  onSubmit,
}: {
  task: TaskView;
  reviews: TaskReviews;
  now: number;
  /** The owner's Submit for verification, once the code is approved (opens its sheet). */
  onSubmit?: () => void;
}): JSX.Element | null {
  const user = useSignedInUser();
  const isOwner = task.ownerId === user._id;
  if (reviews.pending !== null) {
    return (
      <PendingReview
        key={reviews.pending._id}
        task={task}
        reviews={reviews}
        pending={reviews.pending}
        now={now}
        isOwner={isOwner}
        me={user}
      />
    );
  }
  const outcome = reviewOutcome(task, reviews, isOwner);
  if (outcome === null) return null;
  return (
    <OutcomeCard task={task} outcome={outcome} now={now} isOwner={isOwner} onSubmit={onSubmit} />
  );
}

const firstName = (name: string | undefined, fallback: string) => name?.split(" ")[0] ?? fallback;

/** "By Abena Owusu · Mon 30 Nov". */
function byLine(review: Review, now: number, fallback: string): string {
  const who = review.reviewer?.name ?? fallback;
  return review.decidedAt !== undefined
    ? `By ${who} · ${shortDay(review.decidedAt, now)}`
    : `By ${who}`;
}

/** The criteria a review ticked, as rows with their ticks and how many were met. */
function TickedCriteria({ c, task, review }: { c: PageColors; task: TaskView; review: Review }) {
  const criteria = reviewedCriteria(task, review);
  if (criteria.length === 0) return null;
  const ticks = criteria.map((_, i) => review.criteriaMet?.[i] ?? review.decision === "approved");
  return (
    <>
      <CriteriaRows c={c} criteria={criteria} ticks={ticks} />
      <CriteriaProgress
        c={c}
        label="Criteria met"
        done={ticks.filter(Boolean).length}
        total={criteria.length}
      />
    </>
  );
}

function OutcomeCard({
  task,
  outcome,
  now,
  isOwner,
  onSubmit,
}: {
  task: TaskView;
  outcome: ReviewOutcome;
  now: number;
  isOwner: boolean;
  onSubmit?: () => void;
}): JSX.Element {
  const c = usePageColors();
  const { review } = outcome;
  const submitter = firstName(review.submitter?.name, "The owner");

  if (outcome.kind === "verified") {
    return (
      <TaskCard c={c} label="Verified">
        <CardHead
          c={c}
          icon="ribbon-outline"
          tile={colors.green}
          title="Verified"
          line={byLine(review, now, "A verifier")}
          chip="Done"
          chipFill={colors.green}
        />
        {review.reason ? (
          <QuoteBox c={c} text={review.reason} edge={colors.green} caption="Verifier's note" />
        ) : null}
        {review.note !== "" ? (
          <QuoteBox c={c} text={review.note} caption={`${submitter}'s note`} />
        ) : null}
        {review.proofUrl !== undefined ? (
          <ProofChip c={c} url={review.proofUrl} label="Proof accepted" />
        ) : null}
        <TickedCriteria c={c} task={task} review={review} />
        <Divided c={c}>
          <PersonTag
            c={c}
            role="Verified by"
            person={review.reviewer}
            name={review.reviewer?.name ?? "A verifier"}
          />
          <PersonTag
            c={c}
            role="Submitted by"
            person={review.submitter}
            name={review.submitter?.name ?? "The owner"}
          />
        </Divided>
      </TaskCard>
    );
  }

  if (outcome.kind === "changes") {
    const peer = review.stage === "peer_review";
    const owner = isOwner ? "you" : firstName(task.owner?.name, "the owner");
    const next = outcome.next.charAt(0).toUpperCase() + outcome.next.slice(1);
    return (
      <TaskCard c={c} label={peer ? "Sent back from peer review" : "Changes asked for"}>
        <CardHead
          c={c}
          icon="arrow-undo-outline"
          tile={colors.orange}
          title={peer ? "Sent back from peer review" : "Changes asked for"}
          line={byLine(review, now, "The reviewer")}
          chip={`Back with ${owner}`}
          chipFill={colors.peach}
        />
        {review.reason ? <QuoteBox c={c} text={review.reason} edge={colors.orange} /> : null}
        {review.criteriaMet !== undefined ? (
          <TickedCriteria c={c} task={task} review={review} />
        ) : null}
        {review.proofUrl !== undefined ? (
          <ProofChip c={c} url={review.proofUrl} label={peer ? "Code" : "Proof"} />
        ) : null}
        <Hint c={c} text={`${next}.`} center={false} />
      </TaskCard>
    );
  }

  return (
    <TaskCard c={c} label="Code approved">
      <CardHead
        c={c}
        icon="checkmark-circle-outline"
        tile={colors.green}
        title="Code approved"
        line={byLine(review, now, "The peer reviewer")}
        chip="Ready to submit"
        chipFill={colors.green}
      />
      {review.reason ? <QuoteBox c={c} text={review.reason} edge={colors.green} /> : null}
      {review.proofUrl !== undefined ? (
        <ProofChip c={c} url={review.proofUrl} label="Code" />
      ) : null}
      {isOwner && onSubmit !== undefined ? (
        <ButtonPair>
          <WideButton c={c} label="Submit for verification" onPress={onSubmit} />
        </ButtonPair>
      ) : (
        <Hint c={c} text={outcome.next} center={false} />
      )}
    </TaskCard>
  );
}

/** The request waiting for a decision, with the decision for whoever makes it. */
function PendingReview({
  task,
  reviews,
  pending,
  now,
  isOwner,
  me,
}: {
  task: TaskView;
  reviews: TaskReviews;
  pending: Review;
  now: number;
  isOwner: boolean;
  me: { _id: string; name: string };
}): JSX.Element {
  const c = usePageColors();
  const d = useReviewDecision({ task, reviews, pending, isOwner });
  // Which button was pressed, so only it spins while the decision goes through.
  const [pressed, setPressed] = useState<"approve" | "changes" | null>(null);
  const send = (approve: boolean) => {
    setPressed(approve ? "approve" : "changes");
    d.send(approve);
  };
  const { peer, who, canDecide } = d;
  const ticked = d.ticks.filter(Boolean).length;
  const total = task.acceptanceCriteria.length;
  const submitter = pending.submitter?.name ?? "The owner";

  // Who verifies (verifiers.ts): an admin, or for an admin's task the admin task reviewer; nobody
  // when no reviewer is set or the reviewer owns it (the waiting line says why).
  const decider = reviews.verifier;
  const verifier =
    canDecide && !peer
      ? { person: me, name: "You" }
      : decider.kind === "admins"
        ? { person: null, name: "An admin" }
        : decider.name === null || decider.isOwner
          ? { person: null, name: "Nobody yet" }
          : { person: null, name: decider.name };
  const reviewer = task.peerReviewer;

  return (
    <TaskCard c={c} label={peer ? "Peer review" : "Verification"}>
      <CardHead
        c={c}
        icon={peer ? "git-pull-request-outline" : "checkmark-done-outline"}
        tile={peer ? colors.sky : colors.lavender}
        title={d.title}
        line={`${peer ? "Asked" : "Submitted"} by ${submitter} · ${shortDay(pending._creationTime, now)}`}
        chip={peer ? "Peer review" : "Verification"}
        chipFill={peer ? colors.sky : colors.lavender}
      />
      {pending.note !== "" ? <QuoteBox c={c} text={pending.note} /> : null}
      {pending.proofUrl !== undefined ? (
        <ProofChip c={c} url={pending.proofUrl} label={peer ? "Code" : "Proof"} />
      ) : null}

      {!peer && canDecide && total > 0 ? (
        <>
          <Text style={{ ...webType.small, fontWeight: "700", color: c.text }}>
            Tick each acceptance criterion that&apos;s met
          </Text>
          <CriteriaRows
            c={c}
            criteria={task.acceptanceCriteria}
            ticks={d.ticks}
            onToggle={d.toggleTick}
          />
          <CriteriaProgress c={c} label="Criteria ticked" done={ticked} total={total} />
        </>
      ) : null}

      <Divided c={c}>
        {peer ? (
          <PersonTag
            c={c}
            role="Peer reviewer"
            person={reviewer}
            name={canDecide ? "You" : (reviewer?.name ?? "Not set")}
          />
        ) : (
          <PersonTag c={c} role="Verifier" person={verifier.person} name={verifier.name} />
        )}
        <PersonTag
          c={c}
          role="Owner"
          person={task.owner}
          name={isOwner ? "You" : (task.owner?.name ?? "Unassigned")}
        />
      </Divided>

      {!canDecide ? (
        <View style={{ gap: 10 }}>
          <ErrorLine c={c} error={d.error} />
          {d.canWithdraw ? (
            d.confirmingTakeBack ? (
              <>
                <Text style={{ ...webType.small, color: c.text }}>
                  Take it back? It returns to In progress, and{" "}
                  {peer ? (d.reviewerName ?? "the peer reviewer") : "the verifier"} no longer sees
                  it.
                </Text>
                <ButtonPair>
                  <WideButton
                    c={c}
                    label="Keep it"
                    variant="ghost"
                    disabled={d.busy}
                    onPress={() => d.setConfirmingTakeBack(false)}
                  />
                  <WideButton
                    c={c}
                    label="Take it back"
                    fill={colors.orange}
                    busy={d.busy}
                    onPress={d.takeBack}
                  />
                </ButtonPair>
              </>
            ) : (
              <>
                <ButtonPair>
                  <WideButton
                    c={c}
                    label="Take it back"
                    variant="danger"
                    onPress={() => d.setConfirmingTakeBack(true)}
                  />
                </ButtonPair>
                <Hint c={c} text={d.waitingLine} />
              </>
            )
          ) : (
            <Hint c={c} text={d.waitingLine} center={false} />
          )}
        </View>
      ) : peer ? (
        // The peer reviewer: a comment (needed to send it back), then send back or approve.
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row" }}>
            <NoteField
              c={c}
              label={`A comment for ${who}`}
              value={d.note}
              onChange={d.setNote}
              placeholder={`A comment for ${who} (needed to send it back)`}
              maxLength={REVIEW_LIMITS.note}
            />
          </View>
          <ErrorLine c={c} error={d.error} />
          <ButtonPair>
            <WideButton
              c={c}
              label="Send back"
              variant="ghost"
              busy={d.busy && pressed === "changes"}
              disabled={d.busy}
              onPress={() => send(false)}
            />
            <WideButton
              c={c}
              label="Approve the code"
              busy={d.busy && pressed === "approve"}
              disabled={d.busy}
              onPress={() => send(true)}
            />
          </ButtonPair>
        </View>
      ) : d.mode === null ? (
        <View style={{ gap: 8 }}>
          <ErrorLine c={c} error={d.error} />
          <ButtonPair>
            <WideButton
              c={c}
              label="Ask for changes"
              variant="ghost"
              onPress={() => d.setMode("changes")}
            />
            <WideButton
              c={c}
              label="Verify"
              disabled={!d.allTicked}
              onPress={() => d.setMode("approve")}
            />
          </ButtonPair>
          <Hint
            c={c}
            text={
              d.allTicked
                ? total > 0
                  ? "Every criterion ticked."
                  : "No acceptance criteria to tick."
                : `Tick every criterion to verify it (${ticked} of ${total}).`
            }
          />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={{ ...webType.body, fontWeight: "700", color: c.text }}>
            {d.mode === "approve" ? "Verify it?" : `Tell ${who} what needs changing`}
          </Text>
          {d.mode === "changes" && total > 0 ? (
            <Hint
              c={c}
              center={false}
              text={`Tick the criteria that are met above, so ${who} sees what's left.`}
            />
          ) : null}
          <View style={{ flexDirection: "row" }}>
            <NoteField
              c={c}
              label={d.mode === "approve" ? "Note (optional)" : "What needs changing"}
              value={d.note}
              onChange={d.setNote}
              placeholder={
                d.mode === "approve" ? "A note (optional)" : `What needs changing, so ${who} knows`
              }
              maxLength={REVIEW_LIMITS.note}
              autoFocus
            />
          </View>
          <ErrorLine c={c} error={d.error} />
          <ButtonPair>
            <WideButton
              c={c}
              label="Not now"
              variant="ghost"
              disabled={d.busy}
              onPress={d.cancel}
            />
            {d.mode === "approve" ? (
              <WideButton c={c} label="Verify it" busy={d.busy} onPress={() => d.send(true)} />
            ) : (
              <WideButton
                c={c}
                label="Send back for changes"
                fill={colors.orange}
                busy={d.busy}
                onPress={() => d.send(false)}
              />
            )}
          </ButtonPair>
        </View>
      )}
    </TaskCard>
  );
}
