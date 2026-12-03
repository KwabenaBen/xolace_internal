import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import { useRouter, type Href } from "expo-router";
import {
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type JSX,
  type ReactNode,
} from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { api } from "@convex/_generated/api";

import { spokenDay, useToday } from "@/components/logs/log-days";
import { clock, firstName, reviewerOf, ruleValue, timeValue } from "@/components/team-rules/rules";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { ROLE_LABELS } from "@/constants/labels";
import { chooseTheme, useIsDarkTheme } from "@/lib/theme-preference";
import { useSignedInUser } from "@/lib/use-current-user";

import { useEnterFrom, useTweenTo } from "../motion";
import { WEB_PAGE_MAX_WIDTH } from "../page";
import { useHover } from "../use-hover";
import { pressOnEnter, pressOnSpace, SIDEBAR_COLLAPSED_WIDTH, sticky, webType } from "../web-theme";

import { RelightCard } from "./relight-card";

export type SettingsSection = "reminders" | "people" | "rules" | "account";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** The sections, with the Clay Relight rows' symbols and tile colours (the phone's Settings). */
const SECTIONS: {
  key: SettingsSection;
  label: string;
  icon: IconName;
  tile: string;
  href: Href;
}[] = [
  {
    key: "reminders",
    label: "Reminders",
    icon: "bell",
    tile: "rgb(245,110,94)",
    href: "/settings",
  },
  {
    key: "people",
    label: "People",
    icon: "account-multiple",
    tile: "rgb(69,145,250)",
    href: "/settings/people",
  },
  {
    key: "rules",
    label: "Team rules",
    icon: "shield-check",
    tile: "rgb(69,196,115)",
    href: "/settings/team-rules",
  },
  {
    key: "account",
    label: "Account & security",
    icon: "lock",
    tile: "rgb(107,122,153)",
    href: "/settings/account",
  },
];

/** From this window width the Dark mode card and the sections sit in a column on the left. */
export const SETTINGS_SIDE_BY_SIDE = 1180;
const SIDE_WIDTH = 300;
const COLUMN_GAP = 24;
const PAGE_PADDING = 36;

/** The section page's width, from the window's (never measured: see CLAUDE.md). */
export function settingsContentWidth(windowWidth: number): number {
  return (
    Math.min(windowWidth - SIDEBAR_COLLAPSED_WIDTH - 2 * PAGE_PADDING, WEB_PAGE_MAX_WIDTH) -
    (windowWidth >= SETTINGS_SIDE_BY_SIDE ? SIDE_WIDTH + COLUMN_GAP : 0)
  );
}

/** "7 AM" from "7:00 AM": whole hours read shorter in the list. */
function shortClock(value: string): string {
  return value.replace(":00", "");
}

/**
 * The website's Settings pages share this frame, built from the phone's Clay Relight block: the
 * Dark mode switch as its relit scene and the sections as its rows (coloured icon tiles, today's
 * value on the right), in a column that stays in view; the section's page beside it. Narrower
 * than 1180 px, the sections are a row of pills with Dark mode at the end.
 */
export function WebSettingsFrame({
  section,
  children,
}: {
  section: SettingsSection;
  children: ReactNode;
}): JSX.Element {
  const c = usePageColors();
  const router = useRouter();
  const user = useSignedInUser();
  const { today } = useToday();
  const { width } = useWindowDimensions();
  const rules = useQuery(api.settings.list);
  const people = useQuery(api.users.list);
  const wide = width >= SETTINGS_SIDE_BY_SIDE;

  const loading = "…";
  const reviewer = reviewerOf(ruleValue(rules, "adminTaskReviewer"), people ?? []);
  const values: Record<SettingsSection, string> = {
    reminders:
      rules === undefined
        ? loading
        : `${shortClock(clock(timeValue(rules, "morningDigestTime")))} · ${shortClock(
            clock(timeValue(rules, "dailyLogReminderTime"))
          )}`,
    people: people === undefined ? loading : `${people.filter((p) => p.isActive).length} people`,
    rules:
      rules === undefined || people === undefined
        ? loading
        : reviewer.kind === "person"
          ? firstName(reviewer.person.name)
          : reviewer.kind === "invited"
            ? "Invited"
            : "Not set",
    account: ROLE_LABELS[user.role],
  };
  // Back to the Settings tab, or across between the pages over it, so moving between sections
  // never piles pages up behind Back.
  const go = (target: SettingsSection, href: Href) => {
    if (target === section) return;
    if (target === "reminders") router.dismissTo("/settings");
    else if (section === "reminders") router.push(href);
    else router.replace(href);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: PAGE_PADDING,
          paddingTop: 22,
          paddingBottom: 56,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 22 }}>
          <View style={{ gap: 2 }}>
            <Text style={{ ...webType.small, color: c.muted }}>{spokenDay(today)}</Text>
            <Text
              accessibilityRole="header"
              aria-level={1}
              style={{
                fontFamily: fonts.black,
                fontSize: 44,
                lineHeight: 50,
                letterSpacing: -1.4,
                color: c.text,
              }}
            >
              Settings
            </Text>
          </View>

          {!wide ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <View
                role="navigation"
                aria-label="Settings sections"
                style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, flexShrink: 1 }}
              >
                {SECTIONS.map((entry) => (
                  <SectionPill
                    key={entry.key}
                    c={c}
                    label={entry.label}
                    icon={entry.icon}
                    tile={entry.tile}
                    chosen={entry.key === section}
                    onPress={() => go(entry.key, entry.href)}
                  />
                ))}
              </View>
              <View style={{ flex: 1 }} />
              <DarkModePill c={c} />
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 24 }}>
            {wide ? (
              <View style={{ width: SIDE_WIDTH, gap: 14, ...sticky(18) }}>
                <RelightCard />
                <View
                  role="navigation"
                  aria-label="Settings sections"
                  style={{
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: c.hairline,
                    backgroundColor: c.panel,
                    padding: 8,
                    gap: 2,
                  }}
                >
                  {SECTIONS.map((entry) => (
                    <SectionRow
                      key={entry.key}
                      c={c}
                      label={entry.label}
                      icon={entry.icon}
                      tile={entry.tile}
                      value={values[entry.key]}
                      chosen={entry.key === section}
                      onPress={() => go(entry.key, entry.href)}
                    />
                  ))}
                </View>
                <Text style={{ ...webType.tiny, color: c.muted, paddingHorizontal: 6 }}>
                  Dark mode is remembered on this device.
                </Text>
              </View>
            ) : null}
            <PageBody>{children}</PageBody>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** The section's page, easing in when it opens. */
function PageBody({ children }: { children: ReactNode }): JSX.Element {
  const body = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(body, { y: 10, opacity: 0 }, 0.4);
  return (
    <View ref={body} style={{ flex: 1, minWidth: 0, gap: 18 }}>
      {children}
    </View>
  );
}

/** A coloured icon tile, after the Clay Relight rows. */
export function IconTile({
  icon,
  tile,
  size = 34,
}: {
  icon: IconName;
  tile: string;
  size?: number;
}): JSX.Element {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: tile,
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "inset 0px -3px 0px rgba(0,0,0,0.15), inset 0px 2px 0px rgba(255,255,255,0.25)",
      }}
    >
      <MaterialCommunityIcons name={icon} size={size * 0.52} color={colors.white} />
    </View>
  );
}

function SectionRow({
  c,
  label,
  icon,
  tile,
  value,
  chosen,
  onPress,
}: {
  c: PageColors;
  label: string;
  icon: IconName;
  tile: string;
  value: string;
  chosen: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const [first] = useState(() => ({
    fill: chosen ? c.page : c.panel,
    border: chosen ? c.hairline : c.panel,
  }));
  useTweenTo(
    row,
    {
      backgroundColor: chosen ? c.page : lit ? c.panelRaised : c.panel,
      borderColor: chosen ? c.hairline : lit ? c.panelRaised : c.panel,
    },
    0.25
  );
  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      aria-current={chosen ? "page" : undefined}
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: first.border,
        backgroundColor: first.fill,
      }}
    >
      <IconTile icon={icon} tile={tile} />
      <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 14, color: c.text }}>{label}</Text>
      <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted, maxWidth: 90 }}>
        {value}
      </Text>
      <MaterialCommunityIcons name="chevron-right" size={16} color={c.muted} />
    </Pressable>
  );
}

function SectionPill({
  c,
  label,
  icon,
  tile,
  chosen,
  onPress,
}: {
  c: PageColors;
  label: string;
  icon: IconName;
  tile: string;
  chosen: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  const words = useRef<ComponentRef<typeof Text>>(null);
  const [first] = useState(() => ({
    fill: chosen ? c.accent : c.page,
    border: chosen ? c.accent : c.hairline,
    ink: chosen ? c.accentText : c.text,
  }));
  useTweenTo(
    pill,
    {
      backgroundColor: chosen ? c.accent : c.page,
      borderColor: chosen ? c.accent : lit ? c.text : c.hairline,
    },
    0.25
  );
  useTweenTo(words, { color: chosen ? c.accentText : c.text }, 0.25);
  return (
    <Pressable
      ref={pill}
      accessibilityRole="link"
      aria-current={chosen ? "page" : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: first.border,
        backgroundColor: first.fill,
        paddingVertical: 5,
        paddingLeft: 5,
        paddingRight: 14,
      }}
    >
      <IconTile icon={icon} tile={tile} size={26} />
      <Text ref={words} style={{ ...webType.small, fontWeight: "600", color: first.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Narrow windows: Dark mode as the row's last pill, with its switch. */
function DarkModePill({ c }: { c: PageColors }): JSX.Element {
  const isDark = useIsDarkTheme();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  const track = useRef<ComponentRef<typeof View>>(null);
  const knob = useRef<ComponentRef<typeof View>>(null);
  const [first] = useState(() => ({ dark: isDark, border: c.hairline }));
  useTweenTo(pill, { borderColor: hovered || focused ? c.text : c.hairline }, 0.25);
  useTweenTo(track, { backgroundColor: isDark ? "#22c55e" : "#cfc8b8" }, 0.35);
  useTweenTo(knob, { x: isDark ? 14 : 0 }, 0.35);
  return (
    <Pressable
      ref={pill}
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      accessibilityState={{ checked: isDark }}
      aria-checked={isDark}
      onPress={() => chooseTheme(isDark ? "light" : "dark")}
      {...pressOnSpace(() => chooseTheme(isDark ? "light" : "dark"))}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: first.border,
        paddingVertical: 6,
        paddingLeft: 14,
        paddingRight: 8,
      }}
    >
      <Text style={{ ...webType.small, fontWeight: "600", color: c.text }}>Dark mode</Text>
      <View
        ref={track}
        style={{
          width: 36,
          height: 22,
          borderRadius: 11,
          padding: 3,
          backgroundColor: first.dark ? "#22c55e" : "#cfc8b8",
        }}
      >
        <View
          ref={knob}
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: colors.white,
            transform: [{ translateX: first.dark ? 14 : 0 }],
          }}
        />
      </View>
    </Pressable>
  );
}

/** A section's heading and line, with an action on the right (e.g. Invite someone). */
export function SectionHeading({
  c,
  title,
  line,
  action,
}: {
  c: PageColors;
  title: string;
  line?: string;
  action?: ReactNode;
}): JSX.Element {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 24, letterSpacing: -0.5, color: c.text }}
        >
          {title}
        </Text>
        {line !== undefined ? (
          <Text style={{ ...webType.small, color: c.muted }}>{line}</Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}
