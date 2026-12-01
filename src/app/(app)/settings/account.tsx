import type { JSX } from "react";
import { Text, View } from "react-native";

import { useSignOut } from "@/components/settings/use-sign-out";
import { DetailPage, useGoBack, usePageSize } from "@/components/ui/detail-page";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { PillButton } from "@/components/ui/pill-button";
import { RolePill } from "@/components/ui/role-pill";
import { fonts, usePageColors } from "@/components/ui/theme";
import { WebAccount } from "@/components/web/settings/web-account";
import { useIsDesktop } from "@/lib/use-desktop";
import { useSignedInUser } from "@/lib/use-current-user";

/**
 * Settings → Account & security: who you are on Cadence, and sign out. On a wide browser window
 * it's the website's page (WebAccount, in the Settings frame).
 */
export default function AccountScreen(): JSX.Element {
  return useIsDesktop() ? <WebAccount /> : <PhoneAccount />;
}

function PhoneAccount(): JSX.Element {
  const user = useSignedInUser();
  const { signOut, isSigningOut, error } = useSignOut();
  const goBack = useGoBack();
  const { s, content } = usePageSize();
  const c = usePageColors();

  const row = (label: string, value: string) => (
    <View style={{ gap: 2 }}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: c.muted }}>{label}</Text>
      <Text selectable style={{ fontFamily: fonts.semibold, fontSize: 16, color: c.text }}>
        {value}
      </Text>
    </View>
  );

  return (
    <DetailPage title="Account" content={content}>
      <View style={{ gap: 22 * s }}>
        <PageHeader s={s} title={user.name} subtitle={user.title} onBack={goBack} />
        <Panel s={s} title="Account" aside={<RolePill role={user.role} />}>
          {row("Email", user.email)}
          {row("Time zone", user.timezone)}
        </Panel>
        <Text style={{ fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: c.muted }}>
          Your password can&apos;t be seen by anyone, admins included. Forgot it? An admin can give
          you a one-time reset code from People; use Forgot password? on the sign-in screen.
        </Text>
        {error !== null ? (
          <Text
            accessibilityRole="alert"
            style={{ fontFamily: fonts.semibold, fontSize: 14, color: c.danger }}
          >
            {error}
          </Text>
        ) : null}
        <PillButton
          label={isSigningOut ? "Signing out…" : "Sign out"}
          onPress={() => void signOut()}
          isLoading={isSigningOut}
        />
      </View>
    </DetailPage>
  );
}
