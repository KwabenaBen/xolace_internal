import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { calendarDaysBetween, relativeDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { plural, type BoardGroup } from "@/components/board/board-stats";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { StatusPill } from "@/components/ui/task-row";
import { colors, fonts } from "@/components/ui/theme";
import {
  FEATURE_STATUS_LABELS,
  TASK_KIND_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/constants/labels";

import { useEnterFrom, useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

/** Column widths: the task takes what's left. */
const COLUMNS = { owner: 165, status: 160, aside: 140 } as const;
/** Quieter ink on the pastel card: 4.5:1 or better on every pastel (lavender and rose too). */
const INK_MUTED = "rgba(17,17,17,0.78)";
/** A row at rest and while it's hovered or focused: white over the pastel. */
const ROW = { rest: colors.tagFill, lit: "rgba(255,255,255,0.94)" };

/** The fourth column: how late or when it's due, who it's with, who proposed it. */
export type Aside = { main: string; sub?: string; late?: boolean };

/**
 * One feature on a Board list, after the Board's pastel feature cards (the Learnify pin): its
 * stage, title, how many tasks, its own deadline and Open feature; then its tasks as the Board's
 * "Coming up" rows (task, owner, status, and the list's own column). A row opens the task.
 */
export function FeatureGroup({
  group,
  now,
  meId,
  asideLabel,
  aside,
  index,
  headingLevel = 2,
  onOpenTask,
  onOpenFeature,
}: {
  group: BoardGroup;
  now: number;
  meId: string;
  /** The fourth column's heading ("Late", "Due", "With", "Proposed by"). */
  asideLabel: string;
  aside: (task: TaskView) => Aside;
  index: number;
  /** 3 under a section heading (the Waiting page's parts). */
  headingLevel?: 2 | 3;
  onOpenTask: (taskId: string) => void;
  onOpenFeature: (featureId: string) => void;
}): JSX.Element {
  const { feature, tasks } = group;
  const card = useRef<ComponentRef<typeof View>>(null);
  // Fixed when it first appears: a group moving up a place mustn't replay it.
  const [delay] = useState(Math.min(index, 5) * 0.06);
  useEnterFrom(card, { y: 16, opacity: 0 }, 0.5, delay);
  const late = feature.status !== "shipped" && calendarDaysBetween(now, feature.deadline) < 0;
  const due = feature.status === "shipped" ? "Shipped" : relativeDay(feature.deadline, now);

  return (
    <View
      ref={card}
      style={{
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: colors.ink,
        backgroundColor: pastelFor(feature._id),
        paddingTop: 16,
        paddingHorizontal: 16,
        paddingBottom: 10,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <View
          style={{
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 5,
            backgroundColor: colors.tagFill,
            borderWidth: 1,
            borderColor: colors.ink,
          }}
        >
          <Text style={{ ...webType.tiny, fontWeight: "600", color: colors.ink }}>
            {FEATURE_STATUS_LABELS[feature.status]}
          </Text>
        </View>
        <Text
          accessibilityRole="header"
          aria-level={headingLevel}
          numberOfLines={2}
          style={{
            flex: 1,
            minWidth: 200,
            fontFamily: fonts.extraBold,
            fontSize: 21,
            lineHeight: 26,
            letterSpacing: -0.4,
            color: colors.ink,
          }}
        >
          {feature.title}
        </Text>
        <Text style={{ ...webType.small, color: INK_MUTED }}>{plural(tasks.length, "task")}</Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
            backgroundColor: late ? colors.lateCard : "transparent",
          }}
        >
          <Ionicons
            name={late ? "alert-circle" : "calendar-clear-outline"}
            size={13}
            color={late ? colors.white : colors.ink}
          />
          <Text
            style={{ ...webType.tiny, fontWeight: "600", color: late ? colors.white : colors.ink }}
          >
            {due}
          </Text>
        </View>
        <OpenFeature title={feature.title} onPress={() => onOpenFeature(feature._id)} />
      </View>

      <View
        aria-hidden
        style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14 }}
      >
        <HeadCell label="Task" flex />
        <HeadCell label="Owner" width={COLUMNS.owner} />
        <HeadCell label="Status" width={COLUMNS.status} />
        <HeadCell label={asideLabel} width={COLUMNS.aside} right />
      </View>
      <View style={{ gap: 6 }}>
        {tasks.map((task) => (
          <TaskLine
            key={task._id}
            task={task}
            meId={meId}
            aside={aside(task)}
            onOpen={() => onOpenTask(task._id)}
          />
        ))}
      </View>
    </View>
  );
}

function HeadCell({
  label,
  width,
  flex = false,
  right = false,
}: {
  label: string;
  width?: number;
  flex?: boolean;
  right?: boolean;
}): JSX.Element {
  return (
    <Text
      style={{
        ...webType.tiny,
        ...(flex ? { flex: 1 } : { width }),
        fontWeight: "600",
        letterSpacing: 0.5,
        textTransform: "uppercase",
        textAlign: right ? "right" : "left",
        color: INK_MUTED,
      }}
    >
      {label}
    </Text>
  );
}

/** One task: the Board's "Coming up" row on white over the pastel; it slides a little on hover. */
function TaskLine({
  task,
  meId,
  aside,
  onOpen,
}: {
  task: TaskView;
  meId: string;
  aside: Aside;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(row, { backgroundColor: lit ? ROW.lit : ROW.rest, x: lit ? 4 : 0 }, 0.28);
  const owner =
    task.owner === null ? "No owner" : task.owner._id === meId ? "You" : task.owner.name;
  const kind = `${TASK_KIND_LABELS[task.kind]} · ${TASK_PRIORITY_LABELS[task.priority]}`;

  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      accessibilityLabel={`${task.title}. ${kind}. ${owner}, ${TASK_STATUS_LABELS[task.status]}. ${aside.main}${aside.sub !== undefined && aside.sub !== "" ? `, ${aside.sub}` : ""}.`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: ROW.rest,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: colors.ink }}>
          {task.title}
        </Text>
        <Text numberOfLines={1} style={{ ...webType.tiny, color: INK_MUTED }}>
          {kind}
        </Text>
      </View>
      <View style={{ width: COLUMNS.owner, flexDirection: "row", alignItems: "center", gap: 8 }}>
        {task.owner !== null ? (
          <Avatar size={26} fill={pastelFor(task.owner._id)} name={task.owner.name} />
        ) : null}
        <Text numberOfLines={1} style={{ ...webType.small, flex: 1, color: colors.ink }}>
          {owner}
        </Text>
      </View>
      <View style={{ width: COLUMNS.status, alignItems: "flex-start" }}>
        <StatusPill status={task.status} />
      </View>
      <View style={{ width: COLUMNS.aside, alignItems: "flex-end" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {aside.late === true ? (
            <Ionicons name="alert-circle" size={14} color={colors.lateCard} />
          ) : null}
          <Text
            numberOfLines={1}
            style={{ ...webType.small, fontWeight: "700", color: colors.ink }}
          >
            {aside.main}
          </Text>
        </View>
        {aside.sub !== undefined && aside.sub !== "" ? (
          <Text numberOfLines={1} style={{ ...webType.tiny, color: INK_MUTED }}>
            {aside.sub}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** The card's way to its feature page: a white pill that lifts on hover. */
function OpenFeature({ title, onPress }: { title: string; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(pill, lit, { y: -2 });
  useTweenTo(pill, { backgroundColor: lit ? colors.white : colors.tagFill }, 0.25);
  return (
    <Pressable
      ref={pill}
      accessibilityRole="link"
      accessibilityLabel={`Open ${title}`}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(17,17,17,0.25)",
        backgroundColor: colors.tagFill,
        paddingHorizontal: 12,
        paddingVertical: 7,
      }}
    >
      <Text style={{ ...webType.tiny, fontWeight: "600", color: colors.ink }}>Open feature</Text>
      <Ionicons name="arrow-forward" size={12} color={colors.ink} />
    </Pressable>
  );
}
