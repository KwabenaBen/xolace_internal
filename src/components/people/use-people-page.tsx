import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useRef, useState, type JSX } from "react";
import { Text, View } from "react-native";

import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { formatDeadline } from "@convex/lib/dates";
import { formatInviteCode } from "@convex/lib/inviteCodes";

import { hasLiveCode, inviteActions } from "@/components/people/invite-actions";
import { PersonCard } from "@/components/people/person-card";
import { personActions } from "@/components/people/person-actions";
import { ResetCodeSheet, type IssuedResetCode } from "@/components/people/reset-code-sheet";
import { ActionSheet } from "@/components/ui/action-sheet";
import { fonts, usePageColors } from "@/components/ui/theme";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/constants/labels";
import { useSignedInUser } from "@/lib/use-current-user";
import { useNow } from "@/lib/use-now";

export type TeamPerson = FunctionReturnType<typeof api.users.list>[number];
export type PendingInvite = Doc<"invites">;

type Open =
  | { kind: "person"; id: Id<"users"> }
  // The invite as opened, so its sheet can play its exit after it's revoked.
  | { kind: "invite"; id: Id<"invites">; invite: Doc<"invites"> }
  | null;

/** How an invite waiting to be used reads: its code (or that it needs one) and until when. */
export function inviteLines(
  invite: PendingInvite,
  now: number
): { live: boolean; line: string; aside: string; label: string } {
  const live = hasLiveCode(invite, now);
  const line =
    live && invite.code !== undefined
      ? `Code ${formatInviteCode(invite.code)}`
      : invite.code === undefined
        ? "No code yet"
        : "Code expired";
  const aside =
    live && invite.expiresAt !== undefined
      ? `Until ${formatDeadline(invite.expiresAt, now)}`
      : "Needs a code";
  const label = `${invite.email}, invited as ${invite.title}, ${ROLE_LABELS[invite.role]}. ${
    live && invite.code !== undefined
      ? `Code ${invite.code.split("").join(" ")}, ${aside.toLowerCase()}`
      : `${line}.`
  }`;
  return { live, line, aside, label };
}

/**
 * Everything the People page knows and does, for the phone's page and the website's alike: the
 * team (active and deactivated), the invites waiting (admins), each person's facts, and the
 * overlays a click opens: a person's card (with an admin's actions), a reset code just issued,
 * an invite's sheet (its code, a new one, revoke). The server checks every action itself
 * (convex/users.ts, convex/invites.ts, convex/passwords.ts).
 */
export function usePeoplePage() {
  const me = useSignedInUser();
  const isAdmin = me.role === "admin";
  const router = useRouter();
  const c = usePageColors();
  const now = useNow();
  const users = useQuery(api.users.list);
  const settings = useQuery(api.settings.list);
  // Members can't read invites (the query refuses them), so they don't ask.
  const invites = useQuery(api.invites.list, isAdmin ? {} : "skip");
  const setRole = useMutation(api.users.setRole);
  const setActive = useMutation(api.users.setActive);
  const renew = useMutation(api.invites.renew);
  const revoke = useMutation(api.invites.revoke);
  const issueResetCode = useMutation(api.passwords.issueResetCode);
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  // Whose logs to open once their card has closed ("Daily logs" on the card).
  const logsAfterClose = useRef<Id<"users"> | null>(null);
  // A reset code just issued from a card: shown once that card has closed (one sheet at a time).
  const [issuedReset, setIssuedReset] = useState<IssuedResetCode | null>(null);

  const active = (users ?? []).filter((u) => u.isActive);
  const deactivated = (users ?? []).filter((u) => !u.isActive);
  const activeAdmins = active.filter((u) => u.role === "admin").length;
  const pending = (invites ?? []).filter((i) => i.usedAt === undefined);
  const reviewerRef = settings?.find((x) => x.key === "adminTaskReviewer")?.value;
  const reviewerId =
    typeof reviewerRef === "object" && reviewerRef !== null ? reviewerRef.userId : undefined;

  const actionsFor = (person: TeamPerson) =>
    isAdmin
      ? personActions({
          person,
          myId: me._id,
          activeAdmins,
          isReviewer: person._id === reviewerId,
          setRole: async (role) => {
            await setRole({ userId: person._id, role });
            toast(`${person.name} is now ${role === "admin" ? "an admin" : "a member"}`);
          },
          setActive: async (isActive) => {
            await setActive({ userId: person._id, isActive });
            toast(`${person.name} ${isActive ? "reactivated" : "deactivated and signed out"}`);
          },
          resetPassword: async () => {
            const { code } = await issueResetCode({ userId: person._id });
            setIssuedReset({ name: person.name, email: person.email, code });
          },
        })
      : [];

  /** "CMO, Admin, admin task reviewer": the person's facts, read out and shown in the sheet. */
  const factsOf = (person: TeamPerson) =>
    [
      person.title,
      ROLE_LABELS[person.role],
      person._id === reviewerId ? "admin task reviewer" : undefined,
      person.isActive ? undefined : "deactivated",
    ]
      .filter(Boolean)
      .join(", ");

  const openPerson = open?.kind === "person" ? users?.find((u) => u._id === open.id) : undefined;
  const openInvite =
    open?.kind === "invite" ? (pending.find((i) => i._id === open.id) ?? open.invite) : undefined;

  const overlays: JSX.Element = (
    <>
      {openPerson !== undefined ? (
        <PersonCard
          person={openPerson}
          isYou={openPerson._id === me._id}
          isReviewer={openPerson._id === reviewerId}
          actions={actionsFor(openPerson)}
          onOpenLogs={() => {
            logsAfterClose.current = openPerson._id;
          }}
          onClose={() => {
            setOpen(null);
            // "Daily logs": the card has played its exit; now open their logs.
            const userId = logsAfterClose.current;
            logsAfterClose.current = null;
            if (userId !== null) {
              router.push({ pathname: "/logs/[userId]", params: { userId, from: "people" } });
            }
          }}
        />
      ) : null}
      {/* "Reset password": the code, once the card that issued it has gone. */}
      {issuedReset !== null && openPerson === undefined ? (
        <ResetCodeSheet issued={issuedReset} onClose={() => setIssuedReset(null)} />
      ) : null}
      {openInvite !== undefined ? (
        <ActionSheet
          title={openInvite.email}
          subtitle={`Invited as ${openInvite.title}, ${ROLE_LABELS[openInvite.role]}`}
          detail={
            hasLiveCode(openInvite, now) && openInvite.code !== undefined ? (
              <View style={{ gap: 2 }}>
                <Text
                  selectable
                  accessibilityLabel={`Invite code ${openInvite.code.split("").join(" ")}`}
                  style={{ fontFamily: fonts.black, fontSize: 28, letterSpacing: 2, color: c.text }}
                >
                  {formatInviteCode(openInvite.code)}
                </Text>
                {openInvite.expiresAt !== undefined ? (
                  <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: c.muted }}>
                    Works until {formatDeadline(openInvite.expiresAt, now)}. They sign up with this
                    email and the code.
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: c.muted }}>
                No working code. Make one, then send it to them.
              </Text>
            )
          }
          actions={inviteActions({
            invite: openInvite,
            now,
            canShare: process.env.EXPO_OS !== "web",
            canCopy: process.env.EXPO_OS === "web",
            renew: async () => {
              await renew({ inviteId: openInvite._id });
              toast("New code made. The old one stopped working");
            },
            revoke: async () => {
              await revoke({ inviteId: openInvite._id });
              toast("Invite revoked");
            },
          })}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );

  return {
    me,
    isAdmin,
    now,
    loaded: users !== undefined,
    invitesLoaded: !isAdmin || invites !== undefined,
    active,
    deactivated,
    activeAdmins,
    pending,
    reviewerId,
    factsOf,
    showPerson: (id: Id<"users">) => setOpen({ kind: "person", id }),
    showInvite: (invite: PendingInvite) => setOpen({ kind: "invite", id: invite._id, invite }),
    invite: () => router.push("/settings/people/invite"),
    overlays,
  };
}
