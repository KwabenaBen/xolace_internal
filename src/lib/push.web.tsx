/**
 * The website gets no pushes (they're for the phone: push.tsx), so there's nothing to register
 * or open, and signing out on the website leaves the person's phone registered: it's still theirs.
 */

export function PushRegistration(): null {
  return null;
}

export async function forgetThisPhone(_clear: () => Promise<unknown>): Promise<void> {
  // Nothing to forget on the website.
}
