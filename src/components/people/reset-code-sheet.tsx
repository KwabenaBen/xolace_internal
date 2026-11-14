import { ConvexError } from "convex/values";
import type { JSX } from "react";
import { Share, Text, View } from "react-native";

import { RESET_CODE } from "@convex/lib/constants";
import { formatInviteCode } from "@convex/lib/inviteCodes";

import { ActionSheet, type SheetAction } from "@/components/ui/action-sheet";
import { fonts, usePageColors } from "@/components/ui/theme";
import { copyText } from "@/lib/copy-text";

export type IssuedResetCode = { name: string; email: string; code: string };

/** The reset code as a message to send: the code and how to use it. */
function resetMessage({ email, code }: IssuedResetCode): string {
  return `Your Cadence password reset code is ${formatInviteCode(code)}. On the sign-in screen, tap Forgot password? and enter ${email}, this code and a new password. It works once, within ${RESET_CODE.hours} hours.`;
}

/**
 * The one-time reset code an admin just issued (Reset password on a person's card), shown once:
 * the code, how to use it, and Share (the phone's share sheet) or, on the web, Copy. Only its
 * hash is kept, so it can't be shown again: a lost code means issuing a new one.
 */
export function ResetCodeSheet({
  issued,
  onClose,
}: {
  issued: IssuedResetCode;
  onClose: () => void;
}): JSX.Element {
  const c = usePageColors();
  const first = issued.name.trim().split(/\s+/)[0] ?? issued.name;
  const actions: SheetAction[] = [
    process.env.EXPO_OS === "web"
      ? {
          key: "copy",
          label: "Copy code",
          description: "The code and how to use it, ready to paste into a message.",
          run: async () => {
            if (!(await copyText(resetMessage(issued)))) {
              throw new ConvexError({
                code: "INVALID_ARGUMENT",
                message: "Couldn't copy. Select the code and copy it instead.",
              });
            }
          },
          stayOpen: true,
          local: true,
        }
      : {
          key: "share",
          label: "Share code",
          description: "Send it by message or WhatsApp.",
          run: async () => {
            await Share.share({ message: resetMessage(issued) });
          },
          stayOpen: true,
          local: true,
        },
  ];
  return (
    <ActionSheet
      title={`${first}'s reset code`}
      subtitle="Shown once: only you have it."
      detail={
        <View style={{ gap: 2 }}>
          <Text
            selectable
            accessibilityLabel={`Reset code ${issued.code.split("").join(" ")}`}
            style={{ fontFamily: fonts.black, fontSize: 28, letterSpacing: 2, color: c.text }}
          >
            {formatInviteCode(issued.code)}
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: c.muted }}>
            Works once, within {RESET_CODE.hours} hours. {first} taps Forgot password? on the
            sign-in screen and enters their email, this code and a new password. Lost it? Reset
            again for a new one.
          </Text>
        </View>
      }
      actions={actions}
      onClose={onClose}
    />
  );
}
