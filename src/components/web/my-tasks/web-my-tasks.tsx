import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState, type JSX } from "react";
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { api } from "@convex/_generated/api";
import type { TaskView } from "@convex/lib/views";

import { timeAgo } from "@/components/activity/describe";
import { spokenDay, useToday } from "@/components/logs/log-days";
import { UpdateSheet } from "@/components/task/update-sheet";
import { usePageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { ActionButton, WEB_PAGE_MAX_WIDTH } from "../page";
import { SIDEBAR_COLLAPSED_WIDTH, webType } from "../web-theme";

import { AssignedList } from "./assigned-list";
import { DeadlineCalendar } from "./deadline-calendar";
import { IdeaCard, MyProposals } from "./my-proposals";
import { MyTasksHero } from "./my-tasks-hero";
import {
  dayLabel,
  deadlineMarks,
  filterTasks,
  firstName,
  headline,
  partOfDay,
  statusCounts,
  upNext,
  waitingItems,
  workingOn,
  type StatusFilter,
} from "./my-tasks-data";
import { WaitingCards } from "./waiting-cards";
import { WORKING_ON_BAR_SPACE, WorkingOnBar } from "./working-on-bar";

/** From this window width the calendar and proposals sit beside the page (as on the Board). */
const SIDE_BY_SIDE = 1400;
const SIDE_WIDTH = 360;
const GAP = 20;
const PAGE_PADDING = 36;

/**
 * My Tasks on the website layout (a wide browser window), built from the three references the
 * team picked: the Filko dashboard's banner (your week in one line, your next three deadlines as
 * numbered cards), the VOXIE dashboard's bold cards for what's waiting on you, its list for your
 * tasks and its player for the task you're working on, and calendar.me's month for your deadlines
 * (pick a day to see only those). Proposals sit beside them, after Filko's Scheduled column. The
 * phone keeps its own tab ((tabs)/my-tasks.tsx).
 */
export function WebMyTasks(): JSX.Element {
  const user = useSignedInUser();
  const data = useQuery(api.tasks.mine);
  const requests = useQuery(api.extensions.pending);
  const reviews = useQuery(api.reviews.waiting);
  const router = useRouter();
  const c = usePageColors();
  const { now, today } = useToday();
  const { width } = useWindowDimensions();
  const wide = width >= SIDE_BY_SIDE;
  // The main column's width, from the window's (never measured: see CLAUDE.md's website layout).
  const mainWidth =
    Math.min(width - SIDEBAR_COLLAPSED_WIDTH - 2 * PAGE_PADDING, WEB_PAGE_MAX_WIDTH) -
    (wide ? SIDE_WIDTH + GAP : 0);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [day, setDay] = useState<string | null>(null);
  // The task whose update card is open (as it was when opened, so the card keeps it).
  const [updating, setUpdating] = useState<TaskView | null>(null);

  const isAdmin = user.role === "admin";
  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const newTask = () => router.push("/tasks/new");

  // Everything on the page loaded first, so sections don't pop in above what you're reading.
  const loaded = data !== undefined && requests !== undefined && reviews !== undefined;
  const owned = data?.owned ?? [];
  const featureTitle = new Map((data?.features ?? []).map((f) => [f._id as string, f.title]));
  const waiting = loaded ? waitingItems(reviews, requests, now, timeAgo) : [];
  const counts = statusCounts(owned);
  // A status whose last task moved on falls back to every task, for good (so it doesn't quietly
  // come back when a task reaches that status again). Set while rendering, as React suggests for
  // state that follows other data; it settles in one extra render.
  if (loaded && status !== "all" && !counts.some((entry) => entry.status === status)) {
    setStatus("all");
  }
  const shownStatus = loaded && counts.some((entry) => entry.status === status) ? status : "all";
  const marks = deadlineMarks(owned, now);
  const next = upNext(owned);
  const current = loaded ? workingOn(owned) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: PAGE_PADDING,
          paddingTop: 22,
          paddingBottom: current !== undefined ? WORKING_ON_BAR_SPACE + 32 : 56,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 28 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={{ ...webType.small, color: c.muted }}>{spokenDay(today)}</Text>
              <Text accessibilityRole="header" style={{ ...webType.title, color: c.text }}>
                My Tasks
              </Text>
            </View>
            <ActionButton
              label={isAdmin ? "New task" : "Propose a task"}
              icon="add"
              onPress={newTask}
            />
          </View>

          {!loaded ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
          ) : (
            <View
              style={{
                flexDirection: wide ? "row" : "column",
                alignItems: "flex-start",
                gap: wide ? GAP : 28,
              }}
            >
              <View style={[{ gap: 28 }, wide ? { flex: 1, minWidth: 0 } : { width: "100%" }]}>
                <MyTasksHero
                  greeting={`${partOfDay(now)}, ${firstName(user.name)}`}
                  line={headline(owned, waiting.length, now)}
                  next={next}
                  now={now}
                  featureTitle={featureTitle}
                  action={
                    next[0] !== undefined
                      ? { label: "Open the next one", onPress: () => openTask(next[0]._id) }
                      : { label: "Open the Board", onPress: () => router.push("/") }
                  }
                  compact={mainWidth < 900}
                  onOpenTask={openTask}
                />
                {waiting.length > 0 ? (
                  <WaitingCards items={waiting} compact={mainWidth < 900} onOpenTask={openTask} />
                ) : null}
                <AssignedList
                  total={owned.length}
                  tasks={filterTasks(owned, "all", null)}
                  shown={new Set(filterTasks(owned, shownStatus, day).map((task) => task._id))}
                  counts={counts}
                  status={shownStatus}
                  onStatus={setStatus}
                  day={day !== null ? dayLabel(day, now) : null}
                  onClearDay={() => setDay(null)}
                  now={now}
                  featureTitle={featureTitle}
                  onOpenTask={openTask}
                  onOpenBoard={() => router.push("/")}
                />
              </View>

              <View
                style={
                  wide
                    ? { width: SIDE_WIDTH, gap: GAP }
                    : { width: "100%", flexDirection: "row", alignItems: "flex-start", gap: GAP }
                }
              >
                <View style={wide ? undefined : { flex: 1, minWidth: 0, maxWidth: 440 }}>
                  <DeadlineCalendar today={today} marks={marks} selected={day} onSelect={setDay} />
                </View>
                {data.proposals.length > 0 || !isAdmin ? (
                  <View style={wide ? { gap: GAP } : { flex: 1, minWidth: 0, gap: GAP }}>
                    {data.proposals.length > 0 ? (
                      <MyProposals
                        proposals={data.proposals}
                        featureTitle={featureTitle}
                        now={now}
                        onOpenTask={openTask}
                      />
                    ) : null}
                    {!isAdmin ? <IdeaCard onPropose={newTask} /> : null}
                  </View>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {current !== undefined ? (
        <WorkingOnBar
          task={current}
          featureTitle={featureTitle.get(current.featureId)}
          now={now}
          onUpdate={() => setUpdating(current)}
          onOpen={() => openTask(current._id)}
        />
      ) : null}
      {updating !== null ? <UpdateSheet task={updating} onClose={() => setUpdating(null)} /> : null}
    </View>
  );
}
