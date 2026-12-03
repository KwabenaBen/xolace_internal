import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { dayParts, MARK_WORDS, type DayMark } from "@/components/logs/log-days";
import { MARK_COLORS } from "@/components/logs/mark-colors";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, pressOnSpace, sticky, webType } from "../web-theme";

import type { Member } from "./logs-data";

const TEAM_CARD_WIDTH = 340;
const CLEAR = "rgba(127,127,127,0)";
/** The person shown, washed in Cadence's violet (the Tasktally pin's purple). */
const CHOSEN = "rgba(124,110,255,0.16)";
const DOT = 14;
const DOTS_WIDTH = 96;

/**
 * The Logs page's member column, after the Tasktally pin's: "Daily logs", then everyone with a
 * checkbox (ticked people make up the feed), their avatar and name, and their Monday-to-Friday
 * as dots (logged ✓, missed ✕, today ringed); an arrow on hover or focus opens their own logs.
 * "Only me" / "Everyone" ticks quickly. On a person's own logs (`shownId`) there are no
 * checkboxes: the person shown is picked out in violet and a click (or Enter) on anyone opens
 * theirs. It stays in view as the page scrolls, and scrolls inside when it's taller than the
 * window. A labelled landmark.
 */
export function LogsTeamCard({
  members,
  week,
  chosen,
  shownId,
  youId,
  onToggle,
  onOnly,
  onEveryone,
  onOpenPerson,
}: {
  members: Member[];
  /** Monday to Friday. */
  week: string[];
  youId: string;
  onOpenPerson: (userId: string) => void;
} & (
  | {
      /** The Logs page: who's ticked, and how ticking changes it. */
      chosen: ReadonlySet<string>;
      shownId?: undefined;
      onToggle: (userId: string) => void;
      onOnly: (userId: string) => void;
      onEveryone: () => void;
    }
  | {
      /** A person's logs: whose they are. */
      shownId: string;
      chosen?: undefined;
      onToggle?: undefined;
      onOnly?: undefined;
      onEveryone?: undefined;
    }
)): JSX.Element {
  const c = usePageColors();
  const { height } = useWindowDimensions();
  const picking = chosen !== undefined;
  const everyone = picking && chosen.size === members.length;
  return (
    <View
      role="complementary"
      aria-label="Daily logs"
      style={{
        width: TEAM_CARD_WIDTH,
        maxHeight: height - 32,
        alignSelf: "flex-start",
        ...sticky(16),
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 14,
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 4,
          paddingTop: 2,
        }}
      >
        <Text style={{ fontFamily: fonts.bold, fontSize: 18, letterSpacing: -0.3, color: c.text }}>
          Daily logs
        </Text>
        {picking ? (
          <QuietLink
            c={c}
            label={everyone ? "Only me" : "Everyone"}
            onPress={everyone ? () => onOnly(youId) : onEveryone}
          />
        ) : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 6,
          paddingBottom: 8,
          borderBottomWidth: 1,
          borderBottomColor: c.hairline,
        }}
      >
        <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted, flex: 1 }}>
          People {members.length}
        </Text>
        <View
          aria-hidden
          style={{ width: DOTS_WIDTH, flexDirection: "row", justifyContent: "space-between" }}
        >
          {week.map((date) => (
            <Text
              key={date}
              style={{ ...webType.tiny, width: DOT, textAlign: "center", color: c.muted }}
            >
              {dayParts(date).letter}
            </Text>
          ))}
        </View>
      </View>
      <ScrollView style={{ flexShrink: 1 }}>
        <View role="list">
          {members.map((member) => (
            <View key={member.user._id} role="listitem">
              {picking ? (
                <MemberRow
                  c={c}
                  member={member}
                  week={week}
                  isYou={member.user._id === youId}
                  ticked={chosen.has(member.user._id)}
                  // The last one ticked stays (the feed is never empty of people).
                  only={chosen.size === 1 && chosen.has(member.user._id)}
                  onToggle={() => onToggle(member.user._id)}
                  onOpen={() => onOpenPerson(member.user._id)}
                />
              ) : (
                <SwitchRow
                  c={c}
                  member={member}
                  week={week}
                  isYou={member.user._id === youId}
                  shown={member.user._id === shownId}
                  onOpen={() => onOpenPerson(member.user._id)}
                />
              )}
            </View>
          ))}
        </View>
      </ScrollView>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          paddingHorizontal: 6,
          paddingTop: 4,
        }}
      >
        {picking ? (
          <>
            <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>
              Showing <Text style={{ fontWeight: "700", color: c.text }}>{chosen.size}</Text> of{" "}
              {members.length}
            </Text>
            <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>
              Tick to narrow the feed
            </Text>
          </>
        ) : (
          <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>
            Click someone for their logs
          </Text>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 6 }}>
        {(["logged", "missed", "open"] as const).map((mark) => (
          <View key={mark} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Mark mark={mark} size={9} c={c} plain />
            <Text style={{ ...webType.tiny, fontSize: 11, fontWeight: "500", color: c.muted }}>
              {mark === "open" ? "Not yet" : MARK_WORDS[mark]}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * One person: their checkbox and name (one control: a click or Space ticks them), their week as
 * dots, and an arrow (on hover or focus) that opens their logs. The row washes on hover.
 */
function MemberRow({
  c,
  member,
  week,
  isYou,
  ticked,
  only,
  onToggle,
  onOpen,
}: {
  c: PageColors;
  member: Member;
  week: string[];
  isYou: boolean;
  ticked: boolean;
  only: boolean;
  onToggle: () => void;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const [arrowFocused, setArrowFocused] = useState(false);
  const row = useRef<ComponentRef<typeof View>>(null);
  const arrow = useRef<ComponentRef<typeof View>>(null);
  const active = hovered || focused || arrowFocused;
  useTweenTo(row, { backgroundColor: active ? c.panelRaised : CLEAR }, 0.2);
  useTweenTo(arrow, { opacity: active ? 1 : 0, x: active ? 0 : -4 }, 0.2);
  const { user, marks } = member;
  const spokenWeek = week
    .map((date, i) => `${dayParts(date).short} ${MARK_WORDS[marks[i]].toLowerCase()}`)
    .join(", ");
  return (
    <Pressable
      ref={row}
      // A Pressable only for the row's hover; its two controls are inside.
      accessible={false}
      focusable={false}
      tabIndex={-1}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 10,
        paddingHorizontal: 6,
        paddingVertical: 7,
        backgroundColor: CLEAR,
        cursor: "auto",
      }}
    >
      <Pressable
        role="checkbox"
        aria-checked={ticked}
        accessibilityLabel={`${user.name}${isYou ? " (you)" : ""}. This week: ${spokenWeek}${only ? ". The only one shown: tick someone else first" : ""}`}
        onPress={onToggle}
        {...pressOnSpace(onToggle)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10 }}
      >
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 5,
            borderWidth: 1.5,
            borderColor: ticked ? colors.violet : c.hairline,
            backgroundColor: ticked ? colors.violet : "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {ticked ? <Ionicons name="checkmark" size={11} color={colors.white} /> : null}
        </View>
        <Avatar size={26} fill={pastelFor(user._id)} name={user.name} dim={!user.isActive} />
        <Text numberOfLines={1} style={{ ...webType.body, flexShrink: 1, color: c.text }}>
          {user.name}
          {isYou ? <Text style={{ ...webType.tiny, color: c.muted }}> · you</Text> : null}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={isYou ? "Open your logs" : `Open ${user.name}'s logs`}
        onPress={onOpen}
        {...pressOnEnter(onOpen)}
        onFocus={() => setArrowFocused(true)}
        onBlur={() => setArrowFocused(false)}
        hitSlop={6}
      >
        <View ref={arrow} style={{ opacity: 0 }}>
          <Ionicons name="arrow-forward" size={14} color={c.text} />
        </View>
      </Pressable>
      <View
        aria-hidden
        style={{ width: DOTS_WIDTH, flexDirection: "row", justifyContent: "space-between" }}
      >
        {marks.map((mark, i) => (
          <Mark key={week[i]} mark={mark} size={DOT} c={c} />
        ))}
      </View>
    </Pressable>
  );
}

/**
 * One person on someone's logs page: avatar, name and week as one link to their logs; the person
 * shown is washed in violet (and is the current page for screen readers).
 */
function SwitchRow({
  c,
  member,
  week,
  isYou,
  shown,
  onOpen,
}: {
  c: PageColors;
  member: Member;
  week: string[];
  isYou: boolean;
  shown: boolean;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const fill = shown ? CHOSEN : hovered || focused ? c.panelRaised : CLEAR;
  const [rest] = useState(fill);
  useTweenTo(row, { backgroundColor: fill }, 0.2);
  const { user, marks } = member;
  const spokenWeek = week
    .map((date, i) => `${dayParts(date).short} ${MARK_WORDS[marks[i]].toLowerCase()}`)
    .join(", ");
  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      accessibilityLabel={`${user.name}${isYou ? " (you)" : ""}. This week: ${spokenWeek}${shown ? "" : ". Shows their logs"}`}
      aria-current={shown ? "page" : undefined}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 10,
        paddingHorizontal: 6,
        paddingVertical: 7,
        backgroundColor: rest,
      }}
    >
      <Avatar size={26} fill={pastelFor(user._id)} name={user.name} dim={!user.isActive} />
      <Text numberOfLines={1} style={{ ...webType.body, flex: 1, minWidth: 0, color: c.text }}>
        {user.name}
        {isYou ? <Text style={{ ...webType.tiny, color: c.muted }}> · you</Text> : null}
      </Text>
      <View
        aria-hidden
        style={{ width: DOTS_WIDTH, flexDirection: "row", justifyContent: "space-between" }}
      >
        {marks.map((mark, i) => (
          <Mark key={week[i]} mark={mark} size={DOT} c={c} />
        ))}
      </View>
    </Pressable>
  );
}

/** A day's mark as a dot: green ✓, rose ✕, today ringed in lavender, later days a faint ring. */
function Mark({
  mark,
  size,
  c,
  plain = false,
}: {
  mark: DayMark;
  size: number;
  c: PageColors;
  plain?: boolean;
}): JSX.Element {
  const look = MARK_COLORS[mark];
  const filled = mark === "logged" || mark === "missed";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: filled ? look.fill : "transparent",
        borderWidth: filled ? 0 : 1.5,
        borderColor: mark === "open" ? colors.lavender : c.panelHigh,
      }}
    >
      {filled && !plain ? (
        <Ionicons name={mark === "logged" ? "checkmark" : "close"} size={10} color={look.ink} />
      ) : null}
    </View>
  );
}

/** "Only me" / "Everyone": quiet words that darken and underline on hover or focus. */
function QuietLink({
  c,
  label,
  onPress,
}: {
  c: PageColors;
  label: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={6}
    >
      <Text
        style={{
          ...webType.tiny,
          fontWeight: "600",
          color: active ? c.text : c.muted,
          textDecorationLine: active ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
