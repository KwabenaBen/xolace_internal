import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { api } from "@convex/_generated/api";

import { PersonHeadline, PersonPortrait } from "@/components/people/person-card";
import { useSignOut } from "@/components/settings/use-sign-out";
import { ruleValue } from "@/components/team-rules/rules";
import { RolePill } from "@/components/ui/role-pill";
import { fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { SectionHeading, WebSettingsFrame } from "./settings-frame";
import { InfoNote, SettingsCard } from "./settings-parts";

/**
 * Account & security on a computer: your own card in the People card's editorial style (your
 * pastel and initials, the role seal, a heart for you, "You're an ADMIN"), beside your email,
 * time zone and role, how passwords work, and Sign out (the phone's, via useSignOut).
 */
export function WebAccount(): JSX.Element {
  const c = usePageColors();
  const user = useSignedInUser();
  const { signOut, isSigningOut, error } = useSignOut();
  const rules = useQuery(api.settings.list);
  // Your card gets the check stamp when you're the admin task reviewer, as on People.
  const reviewerRef = ruleValue(rules, "adminTaskReviewer");
  const isReviewer =
    typeof reviewerRef === "object" && reviewerRef !== null && reviewerRef.userId === user._id;

  return (
    <WebSettingsFrame section="account">
      <SectionHeading c={c} title="Account & security" line="Who you are on Cadence." />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 16 }}>
        <View
          style={{
            flexGrow: 1.1,
            flexBasis: 0,
            minWidth: 320,
            borderRadius: 26,
            borderWidth: 1,
            borderColor: c.hairline,
            backgroundColor: c.panel,
            overflow: "hidden",
          }}
        >
          <PersonPortrait person={user} isYou isReviewer={isReviewer} />
          <View style={{ padding: 22 }}>
            <PersonHeadline person={user} isYou level={3} />
          </View>
        </View>

        <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 280, gap: 16 }}>
          <SettingsCard c={c} span>
            <Detail c={c} label="Email" value={user.email} />
            <Detail c={c} label="Time zone" value={user.timezone} />
            <View style={{ gap: 4 }}>
              <Text style={{ ...webType.tiny, color: c.muted }}>Role</Text>
              <View style={{ alignSelf: "flex-start" }}>
                <RolePill role={user.role} />
              </View>
            </View>
          </SettingsCard>
          <InfoNote c={c} icon="key-outline">
            Your password can&apos;t be seen by anyone, admins included. Forgot it? An admin can
            give you a one-time reset code from People; use Forgot password? on the sign-in screen.
          </InfoNote>
          {error !== null ? (
            <Text
              accessibilityRole="alert"
              style={{ ...webType.body, fontWeight: "600", color: c.danger }}
            >
              {error}
            </Text>
          ) : null}
          <SignOutButton c={c} busy={isSigningOut} onPress={() => void signOut()} />
        </View>
      </View>
    </WebSettingsFrame>
  );
}

function Detail({ c, label, value }: { c: PageColors; label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ ...webType.tiny, color: c.muted }}>{label}</Text>
      <Text selectable style={{ fontFamily: fonts.semibold, fontSize: 16, color: c.text }}>
        {value}
      </Text>
    </View>
  );
}

/** Sign out: an outline that turns the danger colour on hover or focus. */
function SignOutButton({
  c,
  busy,
  onPress,
}: {
  c: PageColors;
  busy: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = (hovered || focused) && !busy;
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const words = useRef<ComponentRef<typeof Text>>(null);
  const [first] = useState(() => ({ border: c.hairline, ink: c.text }));
  useTweenTo(button, { borderColor: lit ? c.danger : c.hairline }, 0.25);
  useTweenTo(words, { color: lit ? c.danger : c.text }, 0.25);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel={busy ? "Signing out" : "Sign out"}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: first.border,
        backgroundColor: c.page,
        paddingHorizontal: 18,
        paddingVertical: 11,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={c.text} />
      ) : (
        <Ionicons name="log-out-outline" size={17} color={lit ? c.danger : c.text} />
      )}
      <Text ref={words} style={{ ...webType.body, fontWeight: "700", color: first.ink }}>
        {busy ? "Signing out…" : "Sign out"}
      </Text>
    </Pressable>
  );
}
