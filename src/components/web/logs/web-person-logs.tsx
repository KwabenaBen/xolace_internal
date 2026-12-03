import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState, type JSX } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { api } from "@convex/_generated/api";
import { endOfDayGmt, isWeekendDate, shortDay } from "@convex/lib/dates";

import {
  dayName,
  useTeamWeek,
  useToday,
  weekDates,
  type TeamDay,
} from "@/components/logs/log-days";
import { summaryLine, useHistoryWindow, type PersonRange } from "@/components/logs/use-history";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { fonts, usePageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { ActionButton, Breadcrumb, WebPage } from "../page";
import { webType } from "../web-theme";

import { FeedBar, FilterMenu, SearchField } from "./logs-controls";
import {
  emptyWords,
  forTab,
  members,
  personDays,
  shiftWeek,
  tabCounts,
  type LogsTab,
} from "./logs-data";
import { FeedDayGroup } from "./logs-feed";
import { LogsTeamCard } from "./logs-team-card";
import { mondayOf, weekSpan, weekTitle, type FeedFilter } from "./person-logs-data";

/**
 * One person's daily logs on the website layout, in the Logs page's design (after the Tasktally
 * pin): a top bar (where you are; a search through their logs and a filter); on the left the
 * team's column (this week's dots; the person shown picked out; a click opens someone else's); on
 * the right their card (name, title, how the last four weeks went), tabs for All / Logged / Not
 * yet / Missed with counts and a week switcher, then that week's days newest first: each log as
 * an item with its card, and a missed day (or today, not yet written) as one line.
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
  const loadedSummary = useHistoryWindow(userId, today, 0);
  const loadedTeam = useTeamWeek(today);
  // While a new day's data loads, the page keeps what it had (so midnight doesn't empty it).
  const [kept, setKept] = useState<{
    userId: string;
    summary: PersonRange | null;
    team: TeamDay[];
  } | null>(null);
  const ready = loadedSummary !== undefined && loadedTeam.every((day) => day !== undefined);
  if (
    ready &&
    (kept === null ||
      kept.userId !== userId ||
      kept.summary !== loadedSummary ||
      kept.team.some((day, i) => day !== loadedTeam[i]))
  ) {
    setKept({ userId, summary: loadedSummary, team: loadedTeam as TeamDay[] });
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
  if (shown.summary === null) {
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
      // A new person starts afresh (their own week, search and filter).
      key={userId}
      userId={userId}
      fromPeople={fromPeople}
      summary={shown.summary}
      team={shown.team}
      back={back}
      now={now}
      today={today}
    />
  );
}

function PersonLogsView({
  userId,
  fromPeople,
  summary,
  team,
  back,
  now,
  today,
}: {
  userId: string;
  fromPeople: boolean;
  summary: PersonRange;
  team: TeamDay[];
  back: { label: string; onPress: () => void };
  now: number;
  today: string;
}): JSX.Element {
  const me = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const [shownDate, setShownDate] = useState<string | null>(null);
  const [tab, setTab] = useState<LogsTab>("all");
  const [filter, setFilter] = useState<FeedFilter>("everything");
  const [query, setQuery] = useState("");

  const { user, joined } = summary;
  const isMe = user._id === me._id;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const weekDate = shownDate ?? today;
  const days = weekDates(weekDate);
  const shownWeek = useQuery(api.dailyLogs.range, { userId, from: days[0], to: days[6] });
  const onThisWeek = mondayOf(weekDate) === mondayOf(today);
  const atFirstWeek = mondayOf(weekDate) <= mondayOf(joined);

  const feed =
    shownWeek === undefined || shownWeek === null
      ? []
      : personDays(shownWeek, days, today, { filter, query });
  const counts = tabCounts(feed);
  const visible = forTab(feed, tab);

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
  // Your log for today, from the team's week (not the feed, which the search and week narrow).
  const todayLog =
    team[weekDates(today).indexOf(today)]?.people.find((person) => person.user._id === me._id)
      ?.log ?? null;
  const weekend = isWeekendDate(today);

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
            placeholder={isMe ? "Search your logs" : `Search ${firstName}'s logs`}
          />
          <FilterMenu c={c} value={filter} onChange={setFilter} />
          {isMe ? (
            <ActionButton
              label={
                todayLog !== null
                  ? "Edit today's log"
                  : weekend
                    ? "Add a weekend line"
                    : "Write today's log"
              }
              icon={todayLog !== null ? "create-outline" : "add"}
              onPress={() => router.push("/logs/write")}
            />
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 22 }}>
        <LogsTeamCard
          members={members(team, today, me._id)}
          week={weekDates(today).slice(0, 5)}
          shownId={user._id}
          youId={me._id}
          onOpenPerson={openPerson}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.hairline,
              backgroundColor: c.panel,
              padding: 16,
            }}
          >
            <Avatar size={48} fill={pastelFor(user._id)} name={user.name} dim={!user.isActive} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                accessibilityRole="header"
                aria-level={1}
                numberOfLines={1}
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 22,
                  lineHeight: 28,
                  letterSpacing: -0.4,
                  color: c.text,
                }}
              >
                {isMe ? "Your logs" : user.name}
              </Text>
              <Text style={{ ...webType.small, color: c.muted }}>
                {[
                  isMe ? null : user.title,
                  summaryLine(summary),
                  user.isActive ? null : "deactivated",
                ]
                  .filter((part) => part !== null && part !== "")
                  .join(" · ")}
              </Text>
            </View>
          </View>

          <FeedBar
            c={c}
            tab={tab}
            onTab={setTab}
            counts={counts}
            week={{
              title: weekTitle(mondayOf(weekDate), today),
              span: weekSpan(mondayOf(weekDate)),
              // Not before the week they joined.
              onBack: atFirstWeek ? undefined : () => setShownDate(shiftWeek(weekDate, -1)),
              onForward: onThisWeek
                ? undefined
                : () => {
                    const next = shiftWeek(weekDate, 1);
                    setShownDate(mondayOf(next) === mondayOf(today) ? null : next);
                  },
            }}
          />

          {shownWeek === undefined ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 48 }} />
          ) : visible.length === 0 ? (
            <Text style={{ ...webType.body, color: c.muted, paddingVertical: 28 }}>
              {emptyWords({ tab, filter, query })}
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
                  youId={me._id}
                  query={query}
                  single
                  onOpenTask={openTask}
                  onOpenPerson={openPerson}
                />
              );
            })
          )}
          {atFirstWeek && shownWeek !== undefined ? (
            <Text style={{ ...webType.tiny, color: c.muted, paddingTop: 18 }}>
              {`${isMe ? "You" : firstName} joined Cadence on ${shortDay(endOfDayGmt(joined) ?? 0, now)}.`}
            </Text>
          ) : null}
        </View>
      </View>
    </WebPage>
  );
}
