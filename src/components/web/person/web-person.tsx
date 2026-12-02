import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState, type JSX, type ReactNode } from "react";
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { api } from "@convex/_generated/api";
import type { TaskView } from "@convex/lib/views";

import { featureProgress, plural } from "@/components/board/board-stats";
import { featureTeam, teamRole, type TeamMember } from "@/components/feature/feature-team";
import { useToday } from "@/components/logs/log-days";
import { pastelFor } from "@/components/people/avatar";
import { fonts, usePageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { HERE_MS } from "../activity/activity-data";
import { firstName } from "../board-lists/lists-data";
import { ActionButton, Breadcrumb, WEB_PAGE_MAX_WIDTH } from "../page";
import { SIDEBAR_COLLAPSED_WIDTH, webFont, webType } from "../web-theme";

import { DeadlinesCard } from "./deadlines-card";
import { DeliverCard } from "./deliver-card";
import { PersonCard } from "./person-card";
import {
  activeWords,
  deliverables,
  openByDeadline,
  weekRangeArgs,
  workSplit,
  workWeek,
} from "./person-data";
import { PersonGlow, PersonHeader } from "./person-header";
import { CardTitle, PanelCard } from "./person-parts";
import { NextDeadlineCard, ProgressCard } from "./progress-card";
import { ReviewingCards } from "./reviewing-cards";
import { TaskCards } from "./task-cards";
import { WeekCard } from "./week-card";

const PAGE_PADDING = 36;
/** From this window width the side column sits beside the rest (as on the feature page). */
const SIDE_BY_SIDE = 1400;
const SIDE_WIDTH = 360;
const GAP = 20;
/** The task cards' narrowest (they keep one size in a grid of as many columns as fit). */
const TASK_CARD_MIN = 200;

/**
 * One person's work on one feature, on the website layout (the feature page's team opens it),
 * after the user's Crextio, Polysure and AIZCRM pins: their name and where their tasks are with
 * big numbers; their card, their progress by task and their next deadline; their tasks as pastel
 * cards; their deadlines on a timeline; what they still have to deliver; the code tasks they
 * review; and their week of logs. The phone keeps its own page
 * (features/[featureId]/people/[userId].tsx).
 */
export function WebPerson({ featureId, userId }: { featureId: string; userId: string }) {
  const data = useQuery(api.features.get, { featureId });
  const latest = useQuery(api.activity.lastActive);
  const { now, today } = useToday();
  const week = useQuery(api.dailyLogs.range, { userId, ...weekRangeArgs(today) });
  const router = useRouter();
  const c = usePageColors();
  const toBoard = () => router.navigate("/");

  // Everything the page shows arrives before it's drawn (no sections popping in).
  if (data === undefined || latest === undefined || week === undefined) {
    return (
      <Frame>
        <Breadcrumb trail={[{ label: "Board", onPress: toBoard }]} current="Person" />
        <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
      </Frame>
    );
  }
  const member =
    data === null ? undefined : featureTeam(data.tasks).find((m) => m.user._id === userId);
  if (data === null || member === undefined) {
    const toFeature =
      data === null
        ? null
        : () =>
            router.navigate({
              pathname: "/features/[featureId]",
              params: { featureId: data.feature._id },
            });
    return (
      <Frame>
        <Breadcrumb
          trail={[
            { label: "Board", onPress: toBoard },
            ...(data !== null && toFeature !== null
              ? [{ label: data.feature.title, onPress: toFeature }]
              : []),
          ]}
          current="Not found"
        />
        <View style={{ paddingVertical: 80, alignItems: "flex-start", gap: 16 }}>
          <Text style={{ fontFamily: fonts.black, fontSize: 32, color: c.text }}>
            {data === null
              ? "This feature doesn't exist."
              : "This person has no tasks on this feature any more."}
          </Text>
          <ActionButton
            label={toFeature === null ? "Back to the Board" : "Back to the feature"}
            icon="arrow-back"
            onPress={toFeature ?? toBoard}
          />
        </View>
      </Frame>
    );
  }

  const at = latest.find((entry) => entry.userId === member.user._id)?.at ?? null;
  return (
    <WebPersonView
      feature={{
        _id: data.feature._id,
        title: data.feature.title,
        deadline: data.feature.deadline,
      }}
      member={member}
      lastActive={at}
      week={week === null ? { logs: [], missed: [] } : week}
      now={now}
      today={today}
    />
  );
}

/** The page's scrolling frame, with the person's glow behind its top when there is one. */
function Frame({ glow, children }: { glow?: string; children: ReactNode }): JSX.Element {
  const c = usePageColors();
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
        {/* Behind the top of the page, scrolling away with it. */}
        {glow !== undefined ? <PersonGlow color={glow} /> : null}
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 24 }}>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

/** The page from its data. */
function WebPersonView({
  feature,
  member,
  lastActive,
  week,
  now,
  today,
}: {
  feature: { _id: string; title: string; deadline: number };
  member: TeamMember;
  lastActive: number | null;
  week: { logs: Parameters<typeof WeekCard>[0]["logs"]; missed: readonly string[] };
  now: number;
  today: string;
}): JSX.Element {
  const me = useSignedInUser();
  const router = useRouter();
  const { width } = useWindowDimensions();
  // The task under the mouse, and the one whose card has the keyboard: picked out on every card
  // at once (the mouse first). Kept apart, so moving the mouse off one card doesn't drop the
  // other's highlight.
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  // The ring's task, by id (so a change to the list doesn't move it to another task).
  const [chosen, setChosen] = useState<string | null>(null);

  const { user, owns, reviews } = member;
  const progress = featureProgress(owns);
  const open = openByDeadline(owns);
  const at = Math.max(
    0,
    open.findIndex((task) => task._id === chosen)
  );
  // An id whose task has since gone (reassigned, say) counts as none.
  const known = (id: string | null) => (owns.some((task) => task._id === id) ? id : null);
  const picked = known(hovered) ?? known(focused) ?? open[at]?._id ?? null;
  const groups = deliverables(owns);
  const isMe = user._id === me._id;
  const name = firstName(user.name);
  const role = teamRole(member);
  const fill = pastelFor(user._id);
  const wide = width >= SIDE_BY_SIDE;
  // How wide the main column is, from the window (never from a measured layout): the page's
  // width less the sidebar's strip and the padding, capped, less the side column beside it.
  const page = Math.min(WEB_PAGE_MAX_WIDTH, width - SIDEBAR_COLLAPSED_WIDTH - PAGE_PADDING * 2);
  const main = wide ? page - SIDE_WIDTH - GAP : page;
  const columns = Math.max(1, Math.floor((main + 14) / (TASK_CARD_MIN + 14)));

  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const openFeature = () =>
    router.navigate({ pathname: "/features/[featureId]", params: { featureId: feature._id } });
  const openLogs = () => router.push({ pathname: "/logs/[userId]", params: { userId: user._id } });

  const card = (
    <PersonCard
      name={user.name}
      title={user.title}
      role={role}
      fill={fill}
      active={lastActive === null ? null : activeWords(lastActive, now)}
      here={lastActive !== null && now - lastActive < HERE_MS}
      isActive={user.isActive}
    />
  );
  const side = [
    groups.length > 0 ? <DeliverCard key="deliver" groups={groups} /> : null,
    reviews.length > 0 ? (
      <ReviewingCards
        key="reviewing"
        reviews={reviews}
        who={isMe ? "you" : name}
        isMe={isMe}
        isActive={user.isActive}
        now={now}
        onOpen={openTask}
      />
    ) : null,
  ].filter((part) => part !== null);

  return (
    <Frame glow={user.isActive ? fill : undefined}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <Breadcrumb
          trail={[
            { label: "Board", onPress: () => router.navigate("/") },
            { label: feature.title, onPress: openFeature },
          ]}
          current={user.name}
        />
        <ActionButton
          label="Daily logs"
          icon="book-outline"
          variant="secondary"
          onPress={openLogs}
        />
      </View>

      <PersonHeader
        name={user.name}
        line={`${user.title !== "" ? `${user.title} · ` : ""}${role} on`}
        feature={feature.title}
        after={user.isActive ? undefined : "· deactivated"}
        onOpenFeature={openFeature}
        split={workSplit(owns, isMe)}
        isMe={isMe}
        numbers={[
          {
            value: owns.length,
            label: "Tasks",
            spoken: plural(owns.length, "task"),
            icon: "layers-outline",
          },
          {
            value: progress.verified,
            label: "Verified",
            spoken: `${progress.verified} verified`,
            icon: "checkmark-done-outline",
          },
          {
            value: reviews.length,
            label: "Reviewing",
            spoken: `reviewing ${plural(reviews.length, "code task")}`,
            icon: "git-pull-request-outline",
          },
        ]}
      />

      <View style={{ flexDirection: wide ? "row" : "column", alignItems: "flex-start", gap: GAP }}>
        <View style={wide ? { flex: 1, minWidth: 0, gap: GAP } : { width: "100%", gap: GAP }}>
          {owns.length > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "stretch", gap: 16 }}>
              {card}
              <ProgressCard
                owns={owns}
                percent={progress.percent}
                verified={progress.verified}
                picked={picked}
                now={now}
                onPick={setHovered}
                onOpen={openTask}
              />
              <NextDeadlineCard
                open={open}
                at={at}
                now={now}
                onStep={(by) => {
                  const next = open[Math.max(0, Math.min(open.length - 1, at + by))];
                  setChosen(next?._id ?? null);
                  setHovered(null);
                }}
                onOpen={openTask}
              />
            </View>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "stretch", gap: 16 }}>
              {card}
              <ReviewSummary
                reviews={reviews}
                name={isMe ? "you" : name}
                isActive={user.isActive}
              />
            </View>
          )}
          {owns.length > 0 ? (
            <TaskCards
              owns={owns}
              title={isMe ? "Your tasks" : "Their tasks"}
              columns={columns}
              picked={picked}
              now={now}
              onPick={setHovered}
              onFocusPick={setFocused}
              onOpen={openTask}
            />
          ) : null}
          {owns.length > 0 ? (
            <DeadlinesCard
              owns={owns}
              featureDeadline={feature.deadline}
              picked={picked}
              now={now}
              onPick={setHovered}
              onOpen={openTask}
            />
          ) : null}
          <WeekCard
            week={workWeek(today)}
            today={today}
            logs={week.logs}
            missed={week.missed}
            name={name}
            isMe={isMe}
            isActive={user.isActive}
            proofLine={owns.length > 0}
            onOpenLogs={openLogs}
          />
        </View>
        {side.length > 0 ? (
          <View
            style={
              wide
                ? { width: SIDE_WIDTH, gap: GAP }
                : {
                    width: "100%",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "flex-start",
                    gap: GAP,
                  }
            }
          >
            {wide
              ? side
              : side.map((part) => (
                  <View key={part.key} style={{ flexGrow: 1, flexBasis: 320, minWidth: 0 }}>
                    {part}
                  </View>
                ))}
          </View>
        ) : null}
      </View>
    </Frame>
  );
}

/** For someone who only reviews here: how many code tasks, and how many wait on them. */
function ReviewSummary({
  reviews,
  name,
  isActive,
}: {
  reviews: TaskView[];
  name: string;
  isActive: boolean;
}): JSX.Element {
  const c = usePageColors();
  const waiting = reviews.filter((task) => task.status === "in_peer_review").length;
  return (
    <PanelCard style={{ flex: 1, minWidth: 0 }}>
      <CardTitle title="Reviewing here" />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text
          style={{
            fontFamily: webFont,
            fontSize: 44,
            lineHeight: 48,
            fontWeight: "300",
            letterSpacing: -1.5,
            color: c.text,
          }}
        >
          {reviews.length}
        </Text>
        <Text style={{ ...webType.tiny, color: c.muted }}>
          {plural(reviews.length, "code task")}
          {"\n"}
          {/* A deactivated reviewer can't review: the tasks are only in peer review. */}
          {isActive ? `${waiting} waiting on ${name}` : `${waiting} in peer review`}
        </Text>
      </View>
      <View
        style={{
          borderRadius: 20,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: c.hairline,
          padding: 18,
        }}
      >
        <Text style={{ ...webType.body, color: c.muted }}>
          {name === "you" ? "You own" : `${name} owns`} no tasks on this feature;{" "}
          {name === "you" ? "you peer-review" : "they peer-review"} its code.
        </Text>
      </View>
    </PanelCard>
  );
}
