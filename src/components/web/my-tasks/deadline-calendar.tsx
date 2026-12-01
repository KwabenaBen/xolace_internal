import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX, type RefObject } from "react";
import { Pressable, Text, View } from "react-native";

import { MONTH_NAMES } from "@convex/lib/dates";

import { spokenDay } from "@/components/logs/log-days";
import { plural } from "@/components/board/board-stats";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { useEnterFrom, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { monthOf, monthWeeks, shiftMonth, type DeadlineMark, type Month } from "./my-tasks-data";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
const CELL = 38;

/**
 * Your deadlines on a month calendar, after the calendar.me reference's mini month: Monday first,
 * today circled in lime, a dot under each day with your deadlines (red when one is late). Picking
 * a day with deadlines shows only those in the list beside it; picking it again (or the list's
 * chip) shows every day. The arrows change month, the days sliding in from that side.
 */
export function DeadlineCalendar({
  today,
  marks,
  selected,
  onSelect,
}: {
  today: string;
  marks: Map<string, DeadlineMark>;
  selected: string | null;
  onSelect: (date: string | null) => void;
}): JSX.Element {
  const c = usePageColors();
  const [month, setMonth] = useState<Month>(() => monthOf(selected ?? today));
  // Which way the last change went, so the new month slides in from that side.
  const [direction, setDirection] = useState(0);
  const go = (by: number) => {
    setDirection(by);
    setMonth((current) => shiftMonth(current, by));
  };
  const title = `${MONTH_NAMES.long[month.month]} ${month.year}`;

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
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          aria-live="polite"
          // The plain days are hidden from screen readers (a run of bare numbers), so the heading
          // says what today is; the days with deadlines are buttons that say so themselves.
          aria-label={`${title}. Today is ${spokenDay(today)}`}
          style={{ fontFamily: fonts.extraBold, fontSize: 17, letterSpacing: -0.3, color: c.text }}
        >
          {title}
        </Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <RoundArrow icon="chevron-back" label="Last month" onPress={() => go(-1)} />
          <RoundArrow icon="chevron-forward" label="Next month" onPress={() => go(1)} />
        </View>
      </View>

      <View style={{ flexDirection: "row" }}>
        {WEEKDAYS.map((day) => (
          <Text
            key={day}
            aria-hidden
            style={{
              ...webType.tiny,
              flex: 1,
              textAlign: "center",
              fontWeight: "600",
              color: c.muted,
            }}
          >
            {day}
          </Text>
        ))}
      </View>
      <MonthDays
        key={title}
        c={c}
        month={month}
        direction={direction}
        today={today}
        marks={marks}
        selected={selected}
        onSelect={onSelect}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
        <LegendDot color={c.text} label="Your deadlines" />
        <LegendDot color={colors.red} label="Late" />
        <LegendDot color={colors.lime} label="Today" />
      </View>
    </View>
  );
}

/**
 * One month's days, sliding in from the side the month changed to (not on the first showing).
 * The page's colours come from the calendar (`c`), read once: a month is 35 to 42 days.
 */
function MonthDays({
  c,
  month,
  direction,
  today,
  marks,
  selected,
  onSelect,
}: {
  c: PageColors;
  month: Month;
  direction: number;
  today: string;
  marks: Map<string, DeadlineMark>;
  selected: string | null;
  onSelect: (date: string | null) => void;
}): JSX.Element {
  const grid = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(grid, direction === 0 ? {} : { x: direction * 24, opacity: 0 }, 0.35);
  return (
    <View ref={grid} style={{ gap: 4 }}>
      {monthWeeks(month).map((week) => (
        <View key={week[0]} style={{ flexDirection: "row" }}>
          {week.map((date) => {
            const mark = marks.get(date);
            const inMonth = monthOf(date).month === month.month;
            return mark === undefined ? (
              <PlainDay key={date} c={c} date={date} inMonth={inMonth} isToday={date === today} />
            ) : (
              <DeadlineDay
                key={date}
                c={c}
                date={date}
                inMonth={inMonth}
                isToday={date === today}
                mark={mark}
                selected={date === selected}
                onPress={() => onSelect(date === selected ? null : date)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** A day's round face: its number, and a dot when it has deadlines. */
function DayFace({
  circle,
  number,
  dot,
  date,
  inMonth,
  fill,
  ink,
  dotColor,
}: {
  circle?: RefObject<ComponentRef<typeof View> | null>;
  number?: RefObject<ComponentRef<typeof Text> | null>;
  dot?: RefObject<ComponentRef<typeof View> | null>;
  date: string;
  inMonth: boolean;
  fill: string;
  ink: string;
  /** No dot when undefined. */
  dotColor?: string;
}): JSX.Element {
  return (
    <View
      ref={circle}
      style={{
        width: CELL,
        height: CELL,
        borderRadius: CELL / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: fill,
      }}
    >
      <Text
        ref={number}
        style={{ ...webType.small, fontWeight: inMonth ? "600" : "400", color: ink }}
      >
        {Number(date.slice(8))}
      </Text>
      {dotColor !== undefined ? (
        <View
          ref={dot}
          style={{
            position: "absolute",
            bottom: 5,
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: dotColor,
          }}
        />
      ) : null}
    </View>
  );
}

/** A day without deadlines: nothing to pick, so no motion (and no hooks: most days are these). */
function PlainDay({
  c,
  date,
  inMonth,
  isToday,
}: {
  c: PageColors;
  date: string;
  inMonth: boolean;
  isToday: boolean;
}): JSX.Element {
  return (
    <View aria-hidden style={{ flex: 1, alignItems: "center" }}>
      <DayFace
        date={date}
        inMonth={inMonth}
        fill={isToday ? colors.lime : "rgba(127,127,127,0)"}
        ink={isToday ? colors.ink : inMonth ? c.text : c.muted}
      />
    </View>
  );
}

/** A day with your deadlines: a button that picks it, its circle easing as it's hovered or picked. */
function DeadlineDay({
  c,
  date,
  inMonth,
  isToday,
  mark,
  selected,
  onPress,
}: {
  c: PageColors;
  date: string;
  inMonth: boolean;
  isToday: boolean;
  mark: DeadlineMark;
  selected: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const circle = useRef<ComponentRef<typeof View>>(null);
  const number = useRef<ComponentRef<typeof Text>>(null);
  const dot = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(circle);
  const lit = hovered || focused;

  const fill = selected
    ? c.accent
    : isToday
      ? colors.lime
      : lit
        ? c.panelRaised
        : "rgba(127,127,127,0)";
  const ink = selected ? c.accentText : isToday ? colors.ink : inMonth ? c.text : c.muted;
  const dotColor = mark.late ? colors.red : ink;
  // GSAP eases the circle, number and dot between these; React gives only the first ones.
  const [first] = useState({ fill, ink, dotColor });
  useTweenTo(circle, { backgroundColor: fill }, 0.25);
  useTweenTo(number, { color: ink }, 0.25);
  useTweenTo(dot, { backgroundColor: dotColor }, 0.25);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${spokenDay(date)}${isToday ? ", today" : ""}: ${plural(mark.count, "deadline")}${mark.late ? ", late" : ""}`}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{ flex: 1, alignItems: "center" }}
    >
      <DayFace
        circle={circle}
        number={number}
        dot={dot}
        date={date}
        inMonth={inMonth}
        fill={first.fill}
        ink={first.ink}
        dotColor={first.dotColor}
      />
    </Pressable>
  );
}

function RoundArrow({
  icon,
  label,
  onPress,
}: {
  icon: "chevron-back" | "chevron-forward";
  label: string;
  onPress: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(button);
  useTweenTo(
    button,
    { backgroundColor: hovered || focused ? c.panelRaised : "rgba(127,127,127,0)" },
    0.2
  );
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: c.hairline,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={15} color={c.text} />
    </Pressable>
  );
}

function LegendDot({ color, label }: { color: string; label: string }): JSX.Element {
  const c = usePageColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ ...webType.tiny, color: c.muted }}>{label}</Text>
    </View>
  );
}
