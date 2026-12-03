import { useRouter } from "expo-router";
import { useState, type JSX } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { endOfDayGmt, formatDeadline, isWeekendDate, shortDay } from "@convex/lib/dates";

import {
  dayName,
  spokenDay,
  useTeamWeek,
  useToday,
  weekDates,
  type TeamDay,
} from "@/components/logs/log-days";
import { usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { ActionButton, WebPage } from "../page";
import { webType } from "../web-theme";

import { FeedBar, FilterMenu, SearchField } from "./logs-controls";
import {
  emptyWords,
  feedDays,
  forTab,
  members,
  shiftWeek,
  tabCounts,
  type LogsTab,
} from "./logs-data";
import { FeedDayGroup, YourDayCard } from "./logs-feed";
import { LogsTeamCard } from "./logs-team-card";
import { mondayOf, weekSpan, weekTitle, type FeedFilter } from "./person-logs-data";

/**
 * The Logs page on the website layout, after the Tasktally pin: the date and "Logs" with a search
 * through the team's logs, a filter and Write today's log; on the left the team (tick people to
 * narrow the feed; each with their Monday-to-Friday; an arrow opens their logs); on the right
 * your log for today (a box like a message field that opens the log form, or your log with
 * Edit), tabs for All / Logged / Not yet / Missed with counts, a week switcher, and the week's
 * days newest first: each log as an item with its card, who hasn't logged yet today and who
 * missed a day on one line each. The phone keeps its own tab (src/components/logs/).
 */
export function WebLogs(): JSX.Element {
  const user = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const { now, today } = useToday();
  // The week shown (any date in it); this week to start.
  const [shownDate, setShownDate] = useState<string | null>(null);
  const weekDate = shownDate ?? today;
  const thisWeek = useTeamWeek(today);
  const shownWeek = useTeamWeek(weekDate);
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [tab, setTab] = useState<LogsTab>("all");
  const [filter, setFilter] = useState<FeedFilter>("everything");
  const [query, setQuery] = useState("");

  const write = () => router.push("/logs/write");
  const openPerson = (userId: string) =>
    router.push({ pathname: "/logs/[userId]", params: { userId } });
  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });

  // The page waits for this week (the team column and your log) before it's drawn.
  if (thisWeek.some((day) => day === undefined)) {
    return (
      <WebPage>
        <Heading c={c} today={today} />
        <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
      </WebPage>
    );
  }
  const week = thisWeek as TeamDay[];
  const weekdays = weekDates(today).slice(0, 5);
  const team = members(week, today, user._id);
  const ticked = chosen ?? new Set(team.map((member) => member.user._id));
  const todayData = week[weekDates(today).indexOf(today)];
  const mine = todayData.people.find((person) => person.user._id === user._id);
  const weekend = isWeekendDate(today);

  const onThisWeek = mondayOf(weekDate) === mondayOf(today);
  const shownLoaded = shownWeek.every((day) => day !== undefined);
  const shown = shownLoaded ? (shownWeek as TeamDay[]) : null;
  const days =
    shown === null
      ? []
      : // Nobody picked out: everyone that week, someone gone since included.
        feedDays(shown, today, { chosen, filter, query, youId: user._id });
  const counts = tabCounts(days);
  const visible = forTab(days, tab);
  // Nobody was on Cadence that week: nothing further back to see.
  const emptyWeek = shown !== null && shown.every((day) => day.people.length === 0);

  const toggle = (userId: string) => {
    const next = new Set(ticked);
    if (next.has(userId)) {
      // Never none: the last one ticked stays.
      if (next.size > 1) next.delete(userId);
    } else {
      next.add(userId);
    }
    setChosen(next);
  };

  return (
    <WebPage>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          zIndex: 2,
        }}
      >
        <Heading c={c} today={today} />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            flexShrink: 1,
            minWidth: 0,
          }}
        >
          <SearchField
            c={c}
            value={query}
            onChange={setQuery}
            placeholder="Search the team's logs"
          />
          <FilterMenu c={c} value={filter} onChange={setFilter} />
          <ActionButton
            label={
              mine?.log ? "Edit today's log" : weekend ? "Add a weekend line" : "Write today's log"
            }
            icon={mine?.log ? "create-outline" : "add"}
            onPress={write}
          />
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 22 }}>
        <LogsTeamCard
          members={team}
          week={weekdays}
          chosen={ticked}
          youId={user._id}
          onToggle={toggle}
          onOnly={(userId) => setChosen(new Set([userId]))}
          onEveryone={() => setChosen(null)}
          onOpenPerson={openPerson}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <YourDayCard
            c={c}
            you={user}
            dayWords={dayWords(today, now)}
            weekend={weekend}
            log={mine?.log ?? null}
            onWrite={write}
            onOpenTask={openTask}
          />

          <FeedBar
            c={c}
            tab={tab}
            onTab={setTab}
            counts={counts}
            week={{
              title: weekTitle(mondayOf(weekDate), today),
              span: weekSpan(mondayOf(weekDate)),
              // Not while a week loads (quick clicks could pass the first week), nor past it.
              onBack:
                shown === null || emptyWeek
                  ? undefined
                  : () => setShownDate(shiftWeek(weekDate, -1)),
              onForward: onThisWeek
                ? undefined
                : () => {
                    const next = shiftWeek(weekDate, 1);
                    setShownDate(mondayOf(next) === mondayOf(today) ? null : next);
                  },
            }}
          />

          {shown === null ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 48 }} />
          ) : visible.length === 0 ? (
            <Text style={{ ...webType.body, color: c.muted, paddingVertical: 28 }}>
              {emptyWords({ tab, filter, query, emptyWeek })}
            </Text>
          ) : (
            visible.map((day) => {
              const name = dayName(day.date, today, now);
              const date =
                name === "Today" || name === "Yesterday"
                  ? shortDay(endOfDayGmt(day.date) ?? 0, now)
                  : "";
              return (
                <FeedDayGroup
                  key={day.date}
                  c={c}
                  title={name}
                  date={date}
                  logs={day.logs}
                  open={day.open}
                  missed={day.missed}
                  youId={user._id}
                  query={query}
                  onOpenTask={openTask}
                  onOpenPerson={openPerson}
                />
              );
            })
          )}
        </View>
      </View>
    </WebPage>
  );
}

/** "Thursday 3 December 2026" over "Logs". */
function Heading({ c, today }: { c: PageColors; today: string }): JSX.Element {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ ...webType.small, color: c.muted }}>{spokenDay(today)}</Text>
      <Text accessibilityRole="header" aria-level={1} style={{ ...webType.title, color: c.text }}>
        Logs
      </Text>
    </View>
  );
}

/** "Thursday 3 Dec": your log's day. */
function dayWords(date: string, now: number): string {
  return `${spokenDay(date).split(" ")[0]} ${formatDeadline(endOfDayGmt(date) ?? 0, now)}`;
}
