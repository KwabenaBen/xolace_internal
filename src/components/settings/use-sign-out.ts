import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { useState } from "react";

import { api } from "@convex/_generated/api";

import { useIsOffline } from "@/components/offline-banner";
import { getErrorMessage } from "@/lib/errors";
import { forgetThisPhone } from "@/lib/push";
import { useAnnounce } from "@/lib/use-announce";

/**
 * Signing out, for the phone's Account page and the website's: refused while offline (Convex
 * would hold it and spin), the phone forgets its push token first, then the session ends and the
 * root layout's auth guard shows the welcome screen. An error is read out and shown.
 */
export function useSignOut(): {
  signOut: () => Promise<void>;
  isSigningOut: boolean;
  error: string | null;
} {
  const { signOut } = useAuthActions();
  const clearPushToken = useMutation(api.push.clearPushToken);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOffline = useIsOffline();
  useAnnounce(error);

  async function handleSignOut() {
    // Offline, Convex would hold the sign-out (and spin) until the connection's back.
    if (isOffline) {
      setError("You're offline. Sign out once you're back online.");
      return;
    }
    setError(null);
    setIsSigningOut(true);
    try {
      // No more pushes to this phone for this person (on the phone; nothing on the website).
      await forgetThisPhone(clearPushToken);
      // Clears the local session; the root layout's auth guard then shows the welcome screen.
      await signOut();
    } catch (e) {
      setError(getErrorMessage(e, "Couldn't sign out. Check your connection and try again."));
      setIsSigningOut(false);
    }
  }

  return { signOut: handleSignOut, isSigningOut, error };
}
