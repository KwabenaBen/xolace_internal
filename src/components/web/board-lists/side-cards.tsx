import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import type { TaskStatus } from "@convex/lib/validators";
import type { UserSummary } from "@convex/lib/views";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { StatusPill } from "@/components/ui/task-row";
import { colors, fonts, PAPER, type PageColors } from "@/components/ui/theme";

import { LiquidButton } from "../liquid-button";
import { useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { LATE_BANDS } from "./lists-data";

/**
 * The list's one thing to look at first, after the Board's "Next up" (the Learnify pin's dark
 * card): the near-black card in both themes, what it is, its status, the task, its feature, a big
 * number (how late, when it's due, how long it's waited), who, and a liquid button to it.
 */
export function SpotlightCard({
  label,
  status,
  title,
  sub,
  big,
  bigColor,
  person,
  personWords,
  button,
}: {
  label: string;
  status?: TaskStatus;
  title: string;
  sub?: string;
  big: string;
  bigColor: string;
  person?: UserSummary | null;
  personWords?: string;
  button: { label: string; onPress: () => void } | null;
}): JSX.Element {
  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: colors.holoCard,
        padding: 22,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ ...webType.small, color: colors.ink75White }}>{label}</Text>
        {status !== undefined ? <StatusPill status={status} /> : null}
      </View>
      <Text
        numberOfLines={3}
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 22,
          lineHeight: 27,
          letterSpacing: -0.4,
          color: colors.white,
        }}
      >
        {title}
      </Text>
      {sub !== undefined ? (
        <Text numberOfLines={2} style={{ ...webType.small, color: colors.ink75White }}>
          {sub}
        </Text>
      ) : null}
      <Text
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 34,
          lineHeight: 40,
          letterSpacing: -1,
          color: bigColor,
        }}
      >
        {big}
      </Text>
      {personWords !== undefined ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {person !== null && person !== undefined ? (
            <Avatar size={24} fill={pastelFor(person._id)} name={person.name} />
          ) : null}
          <Text numberOfLines={1} style={{ ...webType.small, color: colors.white, flexShrink: 1 }}>
            {personWords}
          </Text>
        </View>
      ) : null}
      {button !== null ? <CardButton label={button.label} onPress={button.onPress} /> : null}
    </View>
  );
}

/** The dark card's button: the liquid arrow button in off-white. */
function CardButton({ label, onPress }: { label: string; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{ alignSelf: "flex-start", borderRadius: 999, marginTop: 4 }}
    >
      <LiquidButton
        label={label}
        fill={PAPER}
        ink={colors.ink}
        active={hovered || focused}
        size={42}
      />
    </Pressable>
  );
}

/** A side card's frame: the page's panel, like the Board's "At a glance". */
function Panel({
  c,
  title,
  children,
  note,
}: {
  c: PageColors;
  title: string;
  children: JSX.Element;
  note?: string;
}): JSX.Element {
  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 18,
        gap: 12,
      }}
    >
      <Text
        accessibilityRole="header"
        aria-level={2}
        style={{ fontFamily: fonts.bold, fontSize: 16, color: c.text }}
      >
        {title}
      </Text>
      {children}
      {note !== undefined ? <Text style={{ ...webType.tiny, color: c.muted }}>{note}</Text> : null}
    </View>
  );
}

/**
 * "How late" (Overdue): a bar per band (1–3 days … 2 weeks +), each as long as its share. Click a
 * band to show only its tasks; again to show all.
 */
export function HowLateCard({
  c,
  counts,
  band,
  onBand,
}: {
  c: PageColors;
  counts: number[];
  band: number | null;
  onBand: (band: number | null) => void;
}): JSX.Element {
  const most = Math.max(1, ...counts);
  return (
    <Panel
      c={c}
      title="How late"
      note={band === null ? "Click a band to show only those." : "Click it again to show them all."}
    >
      <View style={{ gap: 4 }}>
        {LATE_BANDS.map((entry, i) => (
          <BandRow
            key={entry.label}
            c={c}
            label={entry.label}
            fill={entry.fill}
            count={counts[i]}
            share={counts[i] / most}
            chosen={band === i}
            dim={band !== null && band !== i}
            onPress={() => onBand(band === i ? null : i)}
          />
        ))}
      </View>
    </Panel>
  );
}

function BandRow({
  c,
  label,
  fill,
  count,
  share,
  chosen,
  dim,
  onPress,
}: {
  c: PageColors;
  label: string;
  fill: string;
  count: number;
  share: number;
  chosen: boolean;
  dim: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const bar = useRef<ComponentRef<typeof View>>(null);
  const [first] = useState(() => ({ fill: c.panel, width: `${Math.round(share * 100)}%` }));
  useTweenTo(
    row,
    { backgroundColor: lit || chosen ? c.panelRaised : c.panel, opacity: dim ? 0.45 : 1 },
    0.25
  );
  useTweenTo(bar, { width: `${Math.round(share * 100)}%` }, 0.5);
  return (
    <Pressable
      ref={row}
      accessibilityRole="button"
      accessibilityLabel={`${label} late: ${count}`}
      aria-pressed={chosen}
      disabled={count === 0 && !chosen}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 10,
        paddingHorizontal: 8,
        paddingVertical: 7,
        backgroundColor: first.fill,
      }}
    >
      <Text style={{ ...webType.small, width: 76, color: c.text }}>{label}</Text>
      <View
        style={{
          flex: 1,
          height: 10,
          borderRadius: 6,
          backgroundColor: c.panelRaised,
          overflow: "hidden",
        }}
      >
        <View
          ref={bar}
          style={{ height: "100%", width: first.width, borderRadius: 6, backgroundColor: fill }}
        />
      </View>
      <Text
        style={{
          ...webType.small,
          width: 24,
          textAlign: "right",
          fontWeight: "700",
          color: c.text,
        }}
      >
        {count}
      </Text>
    </Pressable>
  );
}

/**
 * "The next 7 days" (Due this week): a day strip from today with how many are due each day (in
 * yellow when any). Click a day to show only its tasks; again to show the week.
 */
export function NextDaysCard({
  c,
  days,
  counts,
  day,
  onDay,
}: {
  c: PageColors;
  days: { weekday: string; date: number; spoken: string }[];
  counts: number[];
  day: number | null;
  onDay: (day: number | null) => void;
}): JSX.Element {
  return (
    <Panel
      c={c}
      title="The next 7 days"
      note={
        day === null ? "Click a day to show only its tasks." : "Click it again to show the week."
      }
    >
      <View style={{ flexDirection: "row", gap: 6 }}>
        {days.map((entry, i) => (
          <DayCell
            key={`${entry.weekday}-${entry.date}`}
            c={c}
            weekday={entry.weekday}
            date={entry.date}
            spoken={entry.spoken}
            count={counts[i]}
            today={i === 0}
            chosen={day === i}
            dim={day !== null && day !== i}
            onPress={() => onDay(day === i ? null : i)}
          />
        ))}
      </View>
    </Panel>
  );
}

function DayCell({
  c,
  weekday,
  date,
  spoken,
  count,
  today,
  chosen,
  dim,
  onPress,
}: {
  c: PageColors;
  weekday: string;
  date: number;
  spoken: string;
  count: number;
  today: boolean;
  chosen: boolean;
  dim: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const cell = useRef<ComponentRef<typeof Pressable>>(null);
  // The chosen day is filled; today is outlined in the page's ink, so the two never look alike.
  const filled = chosen;
  const [first] = useState(() => ({
    fill: filled ? c.accent : c.panel,
    border: filled ? c.accent : today ? c.text : c.hairline,
  }));
  useHoverLift(cell, lit && !filled, { y: -2 });
  useTweenTo(
    cell,
    {
      backgroundColor: filled ? c.accent : c.panel,
      borderColor: filled ? c.accent : lit || today ? c.text : c.hairline,
      opacity: dim ? 0.45 : 1,
    },
    0.25
  );
  const ink = filled ? c.accentText : c.text;
  return (
    <Pressable
      ref={cell}
      accessibilityRole="button"
      accessibilityLabel={`${spoken}: ${count} due`}
      aria-pressed={chosen}
      disabled={count === 0 && !chosen}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flex: 1,
        alignItems: "center",
        gap: 2,
        borderRadius: 14,
        borderWidth: today ? 1.5 : 1,
        borderColor: first.border,
        backgroundColor: first.fill,
        paddingVertical: 10,
      }}
    >
      <Text style={{ ...webType.tiny, color: filled ? c.accentText : c.muted }}>{weekday}</Text>
      <Text style={{ fontFamily: fonts.extraBold, fontSize: 18, lineHeight: 22, color: ink }}>
        {date}
      </Text>
      <View
        style={{
          marginTop: 4,
          minWidth: 20,
          alignItems: "center",
          borderRadius: 999,
          paddingHorizontal: 6,
          paddingVertical: 1,
          backgroundColor: count > 0 ? colors.yellow : c.panelRaised,
        }}
      >
        <Text
          style={{ ...webType.tiny, fontWeight: "700", color: count > 0 ? colors.ink : c.muted }}
        >
          {count}
        </Text>
      </View>
    </Pressable>
  );
}

/** "Waiting on" (Waiting): each kind with its count; a row takes you to its section. */
export function WaitingKindsCard({
  c,
  kinds,
}: {
  c: PageColors;
  kinds: { label: string; count: number; dot: string; onPress: () => void }[];
}): JSX.Element {
  return (
    <Panel c={c} title="Waiting on">
      <View>
        {kinds.map((kind, i) => (
          <KindRow key={kind.label} c={c} {...kind} last={i === kinds.length - 1} />
        ))}
      </View>
    </Panel>
  );
}

function KindRow({
  c,
  label,
  count,
  dot,
  last,
  onPress,
}: {
  c: PageColors;
  label: string;
  count: number;
  dot: string;
  last: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const [first] = useState(c.panel);
  useTweenTo(row, { backgroundColor: hovered || focused ? c.panelRaised : c.panel }, 0.25);
  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${count}. Goes to the section.`}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 10,
        paddingVertical: 11,
        borderRadius: 12,
        backgroundColor: first,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.hairline,
      }}
    >
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 999,
          backgroundColor: dot,
          borderWidth: 1,
          borderColor: colors.ink,
        }}
      />
      <Text style={{ ...webType.body, flex: 1, color: c.text }}>{label}</Text>
      <Text style={{ fontFamily: fonts.extraBold, fontSize: 18, color: c.text }}>{count}</Text>
      <Ionicons name="chevron-forward" size={14} color={c.muted} />
    </Pressable>
  );
}
