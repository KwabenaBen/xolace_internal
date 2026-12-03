import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentProps, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { Avatar, pastelFor } from "@/components/people/avatar";
import {
  clock,
  hoursLabel,
  reviewerOf,
  ruleValue,
  timeValue,
  zoneLabel,
  type Person,
  type TeamRule,
} from "@/components/team-rules/rules";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import type { CurrentUser } from "@/lib/use-current-user";

import { useHoverLift, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type Shortcut = { label: string; icon: IconName; onPress: () => void };

/**
 * You, as the admin, after the Salesforce pin's profile card: your avatar, name, title and the
 * Admin tag, then round shortcuts to the admin's other places (invite someone, People, Team rules,
 * Activity). The line under them names the one you point at or tab to.
 */
export function AdminCard({
  user,
  shortcuts,
}: {
  user: CurrentUser;
  shortcuts: Shortcut[];
}): JSX.Element {
  const c = usePageColors();
  const [named, setNamed] = useState<string | null>(null);
  return (
    <View
      style={{
        alignItems: "center",
        gap: 6,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 20,
      }}
    >
      <Avatar size={84} fill={pastelFor(user._id)} name={user.name} />
      <Text
        numberOfLines={1}
        style={{ fontFamily: fonts.extraBold, fontSize: 19, marginTop: 6, color: c.text }}
      >
        {user.name}
      </Text>
      {user.title !== "" ? (
        <Text style={{ ...webType.small, color: c.muted }}>{user.title}</Text>
      ) : null}
      <View
        style={{
          borderRadius: 999,
          paddingHorizontal: 9,
          paddingVertical: 3,
          backgroundColor: colors.violet,
        }}
      >
        <Text style={{ ...webType.tiny, fontWeight: "700", color: colors.white }}>Admin</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
        {shortcuts.map((shortcut) => (
          <RoundButton
            key={shortcut.label}
            c={c}
            icon={shortcut.icon}
            label={shortcut.label}
            onPress={shortcut.onPress}
            onLit={(lit) => setNamed(lit ? shortcut.label : null)}
            lift
          />
        ))}
      </View>
      <Text aria-hidden style={{ ...webType.tiny, color: c.muted, minHeight: 16 }}>
        {named ?? "Shortcuts"}
      </Text>
    </View>
  );
}

/**
 * The team rules at a glance, after the Salesforce pin's detail list: who verifies admins' tasks,
 * the morning digest and log reminder times, the late window for more time and the time zone,
 * each with a button that opens Team rules (where they're changed). The time zone can't be
 * changed, so it shows a lock.
 */
export function TeamRulesCard({
  rules,
  people,
  onOpenRules,
}: {
  rules: readonly TeamRule[];
  people: readonly Person[];
  onOpenRules: () => void;
}): JSX.Element {
  const c = usePageColors();
  const reviewer = reviewerOf(ruleValue(rules, "adminTaskReviewer"), people);
  const late = ruleValue(rules, "extensionLateWindowHours");
  const rows: { icon: IconName; label: string; value: string; locked?: boolean }[] = [
    {
      icon: "shield-checkmark-outline",
      label: "Admin task reviewer",
      value:
        // Said plainly when the reviewer can't verify yet (Team rules warns about both).
        reviewer.kind === "person"
          ? reviewer.person.isActive
            ? reviewer.person.name
            : `${reviewer.person.name} (deactivated)`
          : reviewer.kind === "invited"
            ? `${reviewer.email !== "" ? reviewer.email : "Someone"} (invited)`
            : "Not chosen",
    },
    {
      icon: "sunny-outline",
      label: "Morning digest",
      value: clock(timeValue(rules, "morningDigestTime")),
    },
    {
      icon: "book-outline",
      label: "Daily log reminder",
      value: clock(timeValue(rules, "dailyLogReminderTime")),
    },
    {
      icon: "hourglass-outline",
      label: "Late window for more time",
      value: hoursLabel(typeof late === "number" ? late : 24),
    },
    {
      icon: "globe-outline",
      label: "Time zone",
      value: zoneLabel(ruleValue(rules, "timeZone")),
      locked: true,
    },
  ];

  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 18,
      }}
    >
      <Text
        accessibilityRole="header"
        aria-level={2}
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 17,
          letterSpacing: -0.3,
          color: c.text,
          marginBottom: 4,
        }}
      >
        Team rules
      </Text>
      {rows.map((row, i) => (
        <View
          key={row.label}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 9,
            borderBottomWidth: i === rows.length - 1 ? 0 : 1,
            borderBottomColor: c.hairline,
          }}
        >
          <Ionicons name={row.icon} size={18} color={c.muted} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ ...webType.tiny, color: c.muted }}>{row.label}</Text>
            <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: c.text }}>
              {row.value}
            </Text>
          </View>
          {row.locked === true ? (
            <View
              role="img"
              aria-label="Set for the team; it can't be changed"
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                opacity: 0.5,
              }}
            >
              <Ionicons name="lock-closed-outline" size={15} color={c.text} />
            </View>
          ) : (
            <RoundButton
              c={c}
              icon="create-outline"
              label={`Change ${row.label.toLowerCase()} in Team rules`}
              onPress={onOpenRules}
              size={32}
            />
          )}
        </View>
      ))}
    </View>
  );
}

/** A round icon button: a wash eases in on hover or focus, and it sinks a little when pressed. */
function RoundButton({
  c,
  icon,
  label,
  onPress,
  onLit,
  size = 40,
  lift = false,
}: {
  c: PageColors;
  icon: IconName;
  label: string;
  onPress: () => void;
  onLit?: (lit: boolean) => void;
  size?: number;
  /** Rise a little too while lit (the profile card's shortcuts). */
  lift?: boolean;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const face = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(face);
  useTweenTo(face, { backgroundColor: lit ? c.panelRaised : c.page }, 0.2);
  useHoverLift(button, lift && lit, { y: -2 });
  const [firstFill] = useState(c.page);

  return (
    <Pressable
      ref={button}
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => {
        setFocused(true);
        onLit?.(true);
      }}
      onBlur={() => {
        setFocused(false);
        onLit?.(false);
      }}
      onHoverIn={() => {
        hover.onHoverIn();
        onLit?.(true);
      }}
      onHoverOut={() => {
        hover.onHoverOut();
        onLit?.(false);
      }}
      {...press}
    >
      <View
        ref={face}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: c.hairline,
          backgroundColor: firstFill,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={size * 0.42} color={c.text} />
      </View>
    </Pressable>
  );
}
