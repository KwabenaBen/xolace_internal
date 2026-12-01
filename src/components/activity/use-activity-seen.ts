import { useMutation, useQuery } from "convex/react";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { api } from "@convex/_generated/api";

/**
 * When you last had the Activity page in view, as it was when this page opened (null before your
 * first visit; undefined while loading). The page coming into view and leaving it (another page
 * pushed over it, the task panel opened over it, or it closing) both move the bookmark on, so the
 * website sidebar's count only counts what arrived while you weren't looking, and the next visit's
 * "new since you last looked" starts from there. The phone's page calls it too, so reading on
 * either clears both.
 */
export function useActivitySince(): number | null | undefined {
  const seen = useQuery(api.activity.seen);
  const markSeen = useMutation(api.activity.markSeen);
  // Kept from the first answer for as long as the page is open: marking it seen changes the
  // query's, and what was new when you came stays marked while you read.
  const [since, setSince] = useState<number | null | undefined>(undefined);
  if (since === undefined && seen !== undefined) setSince(seen.seenAt);
  const ready = since !== undefined;

  useFocusEffect(
    useCallback(() => {
      // Only once the old bookmark is read, or the page's own visit would hide what's new.
      if (!ready) return;
      void markSeen().catch(() => undefined);
      return () => {
        void markSeen().catch(() => undefined);
      };
    }, [ready, markSeen])
  );

  return since;
}
