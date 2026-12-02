import { useMutation } from "convex/react";
import { useState } from "react";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { shortDay } from "@convex/lib/dates";
import { isLateExtension } from "@convex/lib/lateRule";

import { useToast } from "@/components/ui/toast";
import { getErrorMessage } from "@/lib/errors";
import { useAnnounce } from "@/lib/use-announce";

import type { TaskExtensions } from "./use-task-state";

export type ExtensionRequest = TaskExtensions["requests"][number];

/**
 * A request for more time that's waiting for a decision, the logic both cards share (the phone's
 * peach sticker, extension-panel.tsx, and the website's card, web/task/extension-card.tsx), so
 * they can't drift apart: what approving would do, and the decision (Approve with an optional
 * note, Decline with a reason the owner reads) or, for whoever asked, Withdraw. Key the card by
 * the request's id, so a new request starts clean.
 */
export function useExtensionDecision({
  pending,
  featureDeadline,
  windowHours,
  myId,
  now,
}: {
  pending: ExtensionRequest;
  featureDeadline: number;
  windowHours: number;
  /** The signed-in user: whoever asked can withdraw the request. */
  myId: Id<"users">;
  now: number;
}) {
  const decide = useMutation(api.extensions.decide);
  const withdraw = useMutation(api.extensions.withdraw);
  const toast = useToast();
  const [mode, setMode] = useState<"approve" | "decline" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnounce(error);

  const late = isLateExtension({
    type: pending.type,
    requestedAt: pending.requestedAt,
    currentDeadline: pending.currentDeadline,
    // The window in force when they asked, which is what approving applies.
    windowHours: pending.lateWindowHours ?? windowHours,
  });
  const who = pending.requester?.name.split(" ")[0] ?? "The owner";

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

  /** Approves it or declines it; declining needs a reason. */
  function send(approve: boolean) {
    if (!approve && note.trim() === "") {
      setError(`Say why, so ${who} knows.`);
      return;
    }
    void run(
      () => decide({ requestId: pending._id, approve, note }),
      approve ? "Request approved. The deadline moved" : "Request declined"
    );
  }

  return {
    late,
    isAsker: pending.requestedBy === myId,
    movesFeature: pending.requestedDeadline > featureDeadline,
    who,
    until: shortDay(pending.requestedDeadline, now),
    mode,
    setMode,
    note,
    setNote,
    busy,
    error,
    send,
    withdraw: () => void run(() => withdraw({ requestId: pending._id }), "Request withdrawn"),
    /** Closes the note without sending, clearing what was typed. */
    cancel: () => {
      setMode(null);
      setNote("");
      setError(null);
    },
  };
}

/** What approving would do to the task's record, in words. */
export function extensionVerdict(alreadyLate: boolean, late: boolean): string {
  return alreadyLate
    ? "The task already counts as late; approving doesn't change that."
    : late
      ? "Approving it counts the task as late."
      : "A scope change asked for early: approving keeps the task on time.";
}
