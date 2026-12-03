import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type JSX } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { isWeekendDate } from "@convex/lib/dates";

import {
  dayName,
  markFor,
  spokenDay,
  useTeamWeek,
  useToday,
  weekDates,
} from "@/components/logs/log-days";
import {
  entriesOf,
  historyWindow,
  summaryLine,
  useHistoryWindow,
  type HistoryEntry,
  type PersonRange,
} from "@/components/logs/use-history";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { useTweenTo } from "../motion";
import { ActionButton, Breadcrumb, WebPage } from "../page";
import { useHover } from "../use-hover";
import { pressOnSpace, webType } from "../web-theme";

import { WebLogContent, WebMarkPill, WebWeekPills } from "./log-parts";
import { entryShows, mondayOf, weekList, type FeedFilter } from "./person-logs-data";
import { LogsSide } from "./person-logs-side";

const CLEAR = "rgba(127,127,127,0)";
const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: "everything", label: "Everything" },
  { value: "tasks", label: "Mentions a task" },
  { value: "edited", label: "Edited after writing" },
];

type TeamDay = NonNullable<ReturnType<typeof useTeamWeek>[number]>;

/**
 * One person's logs on the website layout: their pastel as a hero (name, title, how the last four
 * weeks went, and their week), then every log and missed weekday, newest first, as a timeline,
 * four weeks at a time. Beside it, after the Tasktally pin's member column, a "Daily logs" card
 * to switch person or jump to a week; above it, a search through their logs and a filter.
 */
export function WebPersonLogs({
  userId,
  fromPeople = false,
}: {
  userId: string;
  /** Opened from their card on People: the breadcrumb leads back there instead of to Logs. */
  fromPeople?: boolean;
}): JSX.Element {
  const router = useRouter();
  const c = usePageColors();
  const { now, today } = useToday();
  const loadedFirst = useHistoryWindow(userId, today, 0);
  const loadedWeek = useTeamWeek(today);
  // While a new day's (or the same person's refreshed) data loads, the page keeps what it had,
  // so it doesn't empty itself (and lose the search) at midnight.
  const [kept, setKept] = useState<{
    userId: string;
    first: PersonRange | null;
    week: TeamDay[];
  } | null>(null);
  const ready = loadedFirst !== undefined && loadedWeek.every((day) => day !== undefined);
  if (
    ready &&
    (kept === null ||
      kept.userId !== userId ||
      kept.first !== loadedFirst ||
      kept.week.some((day, i) => day !== loadedWeek[i]))
  ) {
    setKept({ userId, first: loadedFirst, week: loadedWeek as TeamDay[] });
  }
  const shown = kept !== null && kept.userId === userId ? kept : null;
  const back = fromPeople
    ? { label: "People", onPress: () => router.navigate("/settings/people") }
    : { label: "Logs", onPress: () => router.navigate("/logs") };

  // Everything the page shows arrives before it's drawn (no sections popping in).
  if (shown === null) {
    return (
      <WebPage>
        <Breadcrumb trail={[back]} current="Person" />
        <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
      </WebPage>
    );
  }
  if (shown.first === null) {
    return (
      <WebPage>
        <Breadcrumb trail={[back]} current="Not found" />
        <View style={{ paddingVertical: 80, alignItems: "flex-start", gap: 16 }}>
          <Text style={{ fontFamily: fonts.black, fontSize: 32, color: c.text }}>
            This person doesn&apos;t exist.
          </Text>
          <ActionButton label={`Back to ${back.label}`} icon="arrow-back" onPress={back.onPress} />
        </View>
      </WebPage>
    );
  }
  return (
    <PersonLogsView
      // A new person starts afresh (their own search, filter and weeks).
      key={userId}
      userId={userId}
      fromPeople={fromPeople}
      first={shown.first}
      teamWeek={shown.week}
      back={back}
      now={now}
      today={today}
    />
  );
}

function PersonLogsView({
  userId,
  fromPeople,
  first,
  teamWeek,
  back,
  now,
  today,
}: {
  userId: string;
  fromPeople: boolean;
  first: PersonRange;
  teamWeek: TeamDay[];
  back: { label: string; onPress: () => void };
  now: number;
  today: string;
}): JSX.Element {
  const me = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const [windows, setWindows] = useState(1);
  const [older, setOlder] = useState<Record<number, PersonRange>>({});
  const [filter, setFilter] = useState<FeedFilter>("everything");
  const [query, setQuery] = useState("");

  const { user } = first;
  const isMe = user._id === me._id;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  // Every window loaded so far, newest first.
  const olderRanges = Array.from({ length: windows - 1 }, (_, i) => older[i + 1]);
  const entries: HistoryEntry[] = [
    ...entriesOf(first),
    ...olderRanges.filter((range) => range !== undefined).flatMap((range) => entriesOf(range)),
  ];
  const loadingOlder = olderRanges.some((range) => range === undefined);
  const more = historyWindow(today, windows - 1).from > first.joined;
  const searching = query.trim() !== "" || filter !== "everything";
  const visible = entries.filter((entry) => entryShows(entry, { filter, query }));
  const hasToday = entries.some((entry) => entry.date === today);
  const openToday =
    !isWeekendDate(today) && !hasToday && today >= first.joined && user.isActive ? today : null;

  // The team for the side card: today's people, each with this week's weekdays so far.
  const week = weekDates(today);
  const todayData = teamWeek[week.indexOf(today)];
  const people = todayData.people.map((person) => {
    const marks = week.map((date, i) =>
      isWeekendDate(date)
        ? "off"
        : markFor(
            date,
            today,
            teamWeek[i].people.find((p) => p.user._id === person.user._id)
          )
    );
    const count = (mark: string) => marks.filter((m) => m === mark).length;
    return {
      user: person.user,
      logged: count("logged"),
      missed: count("missed"),
      due: count("logged") + count("missed") + count("open"),
    };
  });
  const byDate = new Map(entriesOf(first).map((entry) => [entry.date, entry]));
  const marks = week.map((date) => markFor(date, today, byDate.get(date)));

  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const openPerson = (id: string) => {
    if (id === userId) return;
    router.replace({
      pathname: "/logs/[userId]",
      // Keeps the way back to People when the page was opened from there.
      params: fromPeople ? { userId: id, from: "people" } : { userId: id },
    });
  };
  const jumpTo = (monday: string) => {
    const scroll = () =>
      document
        .getElementById(weekAnchor(monday))
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (searching) {
      // The week may be hidden by the search or the filter: show everything, then go there.
      setFilter("everything");
      setQuery("");
      setTimeout(scroll, 60);
    } else {
      scroll();
    }
  };

  // The first row of each week is where a jump from the side card lands.
  const firstOfWeek = new Set<string>();
  const seen = new Set<string>();
  for (const entry of visible) {
    const monday = mondayOf(entry.date);
    if (!seen.has(monday)) {
      seen.add(monday);
      firstOfWeek.add(entry.date);
    }
  }

  return (
    <WebPage>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          zIndex: 2,
        }}
      >
        <Breadcrumb trail={[back]} current={isMe ? "Your logs" : user.name} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <SearchField
            c={c}
            value={query}
            onChange={setQuery}
            placeholder={isMe ? "Search your logs" : `Search ${firstName}'s logs`}
          />
          <FilterMenu c={c} value={filter} onChange={setFilter} />
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 22 }}>
        <LogsSide
          people={people}
          shownId={user._id}
          weeks={weekList(entries, openToday)}
          today={today}
          onPerson={openPerson}
          onWeek={jumpTo}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 24 }}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 28,
              borderRadius: 28,
              borderWidth: 1.5,
              borderColor: colors.ink,
              backgroundColor: pastelFor(user._id),
              padding: 28,
            }}
          >
            <View
              style={{
                flexGrow: 1,
                flexBasis: 360,
                minWidth: 0,
                flexDirection: "row",
                gap: 20,
                alignItems: "center",
              }}
            >
              <Avatar size={76} fill={colors.tagFill} name={user.name} dim={!user.isActive} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text
                  accessibilityRole="header"
                  aria-level={1}
                  style={{
                    fontFamily: fonts.black,
                    fontSize: 40,
                    lineHeight: 46,
                    letterSpacing: -1.2,
                    color: colors.ink,
                  }}
                >
                  {isMe ? "Your logs" : user.name}
                </Text>
                <Text style={{ ...webType.body, fontSize: 15, color: colors.ink }}>
                  {isMe ? summaryLine(first) : `${user.title} · ${summaryLine(first)}`}
                </Text>
              </View>
            </View>
            <View
              style={{
                flexBasis: 360,
                flexGrow: 0,
                gap: 12,
                borderRadius: 20,
                borderWidth: 1.5,
                borderColor: colors.ink,
                backgroundColor: colors.tagFill,
                padding: 20,
              }}
            >
              <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink }}>
                This week
              </Text>
              <WebWeekPills week={week} today={today} marks={marks} />
            </View>
          </View>

          <View
            style={{
              borderRadius: 22,
              borderWidth: 1,
              borderColor: c.hairline,
              backgroundColor: c.panel,
              paddingHorizontal: 24,
              paddingVertical: 8,
            }}
          >
            {visible.length === 0 ? (
              <Text style={{ ...webType.body, color: c.muted, paddingVertical: 18 }}>
                {query.trim() !== ""
                  ? `Nothing matches “${query.trim()}”.`
                  : searching
                    ? "No logs like that in these weeks."
                    : "Nothing logged in these weeks."}
              </Text>
            ) : (
              visible.map((entry) => (
                <TimelineRow
                  key={entry.date}
                  c={c}
                  entry={entry}
                  today={today}
                  now={now}
                  query={query}
                  anchor={
                    firstOfWeek.has(entry.date) ? weekAnchor(mondayOf(entry.date)) : undefined
                  }
                  onOpenTask={openTask}
                />
              ))
            )}
            {olderRanges.map((_, i) => (
              <WindowLoader
                key={i + 1}
                userId={userId}
                today={today}
                index={i + 1}
                onLoaded={(range) => setOlder((all) => ({ ...all, [i + 1]: range }))}
              />
            ))}
            <View
              style={{
                paddingVertical: 18,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              {more ? (
                <ActionButton
                  label="Show earlier"
                  icon="time-outline"
                  variant="secondary"
                  onPress={() => setWindows((n) => n + 1)}
                />
              ) : (
                <Text style={{ ...webType.small, color: c.muted }}>
                  {isMe ? "You" : firstName} joined Cadence on {spokenDay(first.joined)}.
                </Text>
              )}
              {/* Beside the button, so it keeps the keyboard's place while the weeks load. */}
              {loadingOlder ? <ActivityIndicator color={c.text} /> : null}
            </View>
          </View>
        </View>
      </View>
    </WebPage>
  );
}

/** The id a week's first row carries, for the side card's jump. */
function weekAnchor(monday: string): string {
  return `logs-week-${monday}`;
}

/** A day with a log or a missed weekday: the date on the left, the log on the right. */
function TimelineRow({
  c,
  entry,
  today,
  now,
  query,
  anchor,
  onOpenTask,
}: {
  c: PageColors;
  entry: HistoryEntry;
  today: string;
  now: number;
  query: string;
  /** The first row of a week: where a jump from the side card lands. */
  anchor?: string;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  return (
    <View
      nativeID={anchor}
      style={
        {
          flexDirection: "row",
          gap: 24,
          paddingVertical: 18,
          borderBottomWidth: 1,
          borderBottomColor: c.hairline,
          scrollMarginTop: 16,
        } as object
      }
    >
      <View style={{ width: 150, gap: 6 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          accessibilityLabel={spokenDay(entry.date)}
          style={{ ...webType.heading, color: c.text }}
        >
          {dayName(entry.date, today, now)}
        </Text>
        <WebMarkPill mark={markFor(entry.date, today, entry)} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {entry.log ? (
          <WebLogContent
            log={entry.log}
            ink={c.text}
            muted={c.muted}
            query={query}
            onOpenTask={onOpenTask}
          />
        ) : (
          <Text style={{ ...webType.body, color: c.muted }}>No log that weekday.</Text>
        )}
      </View>
    </View>
  );
}

/** Loads an older four weeks and hands them up (it draws nothing itself). */
function WindowLoader({
  userId,
  today,
  index,
  onLoaded,
}: {
  userId: string;
  today: string;
  index: number;
  onLoaded: (range: PersonRange) => void;
}): null {
  const range = useHistoryWindow(userId, today, index);
  // Hands up the window when it arrives (or changes on the server), not on every render.
  const report = useEffectEvent((loaded: PersonRange) => onLoaded(loaded));
  useEffect(() => {
    if (range !== undefined && range !== null) report(range);
  }, [range]);
  return null;
}

/**
 * The search box: an icon, the field, a clear button once there's text (Escape clears too); the
 * edge darkens on focus.
 */
function SearchField({
  c,
  value,
  onChange,
  placeholder,
}: {
  c: PageColors;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
}): JSX.Element {
  const [focused, setFocused] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(box, { borderColor: focused ? c.text : c.hairline }, 0.2);
  const clear = () => {
    onChange("");
    // The clear button goes away: the keyboard stays in the search box.
    input.current?.focus();
  };
  return (
    <View
      ref={box}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        width: 320,
        height: 38,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: c.page,
        paddingHorizontal: 12,
      }}
    >
      <Ionicons name="search-outline" size={15} color={c.muted} />
      <TextInput
        ref={input}
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyPress={(event) => {
          if (event.nativeEvent.key === "Escape" && value !== "") onChange("");
        }}
        style={{
          flex: 1,
          ...webType.small,
          fontWeight: "500",
          color: c.text,
          ...({ outlineStyle: "none" } as object),
        }}
      />
      {value !== "" ? <ClearButton c={c} onPress={clear} /> : null}
    </View>
  );
}

function ClearButton({ c, onPress }: { c: PageColors; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Clear the search"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={8}
      style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name="close-circle" size={17} color={hovered || focused ? c.text : c.muted} />
    </Pressable>
  );
}

/**
 * The Filter: a button that opens a short list of what kind of log to show. Escape, a click
 * outside, or moving the keyboard out of it closes it, and the keyboard goes back to the button.
 */
function FilterMenu({
  c,
  value,
  onChange,
}: {
  c: PageColors;
  value: FeedFilter;
  onChange: (value: FeedFilter) => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const menu = useRef<ComponentRef<typeof View>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(button, { borderColor: hovered || focused || open ? c.text : c.hairline }, 0.2);
  const chosen = FILTERS.find((option) => option.value === value);

  const close = useEffectEvent((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    // Closes once the keyboard has moved on past the list.
    const onFocusIn = (event: FocusEvent) => {
      const list = menu.current as unknown as HTMLElement | null;
      const from = button.current as unknown as HTMLElement | null;
      const target = event.target as Node | null;
      if (list !== null && target !== null && !list.contains(target) && target !== from) {
        close(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  return (
    <View style={{ position: "relative", zIndex: 3 }}>
      <Pressable
        ref={button}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Filter: ${chosen?.label ?? "Everything"}`}
        onPress={() => setOpen((was) => !was)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...hover}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          height: 38,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: rest,
          backgroundColor: c.page,
          paddingHorizontal: 12,
        }}
      >
        <Ionicons
          name="options-outline"
          size={15}
          color={value === "everything" ? c.muted : c.text}
        />
        <Text
          style={{
            ...webType.small,
            fontWeight: "500",
            color: value === "everything" ? c.muted : c.text,
          }}
        >
          {value === "everything" ? "Filter" : chosen?.label}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={c.muted} />
      </Pressable>
      {open ? (
        <>
          {/* A click anywhere else closes it (a mouse-only backdrop: not a stop for the keyboard). */}
          <Pressable
            aria-hidden
            accessible={false}
            focusable={false}
            tabIndex={-1}
            onPress={() => setOpen(false)}
            style={styles.backdrop}
          />
          <View
            ref={menu}
            role="radiogroup"
            aria-label="Show"
            style={{
              position: "absolute",
              top: 44,
              right: 0,
              width: 220,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.hairline,
              backgroundColor: c.panel,
              padding: 6,
              gap: 2,
              boxShadow: "0 12px 30px rgba(0,0,0,0.25)",
            }}
          >
            {FILTERS.map((option) => (
              <MenuItem
                key={option.value}
                c={c}
                label={option.label}
                chosen={option.value === value}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                  // The list goes away: the keyboard goes back to the Filter button.
                  button.current?.focus();
                }}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function MenuItem({
  c,
  label,
  chosen,
  onPress,
}: {
  c: PageColors;
  label: string;
  chosen: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const item = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(item, { backgroundColor: hovered || focused ? c.panelRaised : CLEAR }, 0.15);
  return (
    <Pressable
      ref={item}
      role="radio"
      aria-checked={chosen}
      onPress={onPress}
      {...pressOnSpace(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        backgroundColor: CLEAR,
      }}
    >
      <Text style={{ ...webType.small, fontWeight: chosen ? "600" : "500", color: c.text }}>
        {label}
      </Text>
      {chosen ? <Ionicons name="checkmark" size={15} color={c.text} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "fixed" as "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});
