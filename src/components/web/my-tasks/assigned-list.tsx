import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { calendarDaysBetween, formatDeadline, relativeDay } from "@convex/lib/dates";
import type { LiveTaskStatus } from "@convex/lib/validators";
import type { TaskView } from "@convex/lib/views";

import { clampPercent } from "@/components/ui/progress-bar";
import {
  colors,
  fonts,
  STATUS_COLORS,
  usePageColors,
  type PageColors,
} from "@/components/ui/theme";
import { TASK_KIND_LABELS, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/constants/labels";

import { usePressScale, useTweenTo } from "../motion";
import { SlidingTabs } from "../page";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { KIND_ICONS, type StatusFilter } from "./my-tasks-data";

const COLUMNS = { status: 170, progress: 130, due: 110 } as const;

/**
 * "Assigned to me" on the website's My Tasks, after the VOXIE dashboard's list: status pills to
 * filter by (the highlight slides between them), a chip for the day picked on the calendar, then
 * a row per task: a sticker square in its status colour with its kind's icon, the title, its
 * feature, type and priority, its status, progress and when it's due. A row's wash fades in on
 * hover or focus and an arrow slides in; it opens the task. Every row stays on the page and the
 * filters only hide rows, so switching filters never builds rows afresh (that cost a dropped frame
 * or two).
 */
export function AssignedList({
  total,
  tasks,
  shown,
  counts,
  status,
  onStatus,
  day,
  onClearDay,
  now,
  featureTitle,
  onOpenTask,
  onOpenBoard,
}: {
  /** How many tasks you have, before filtering. */
  total: number;
  /** All your tasks, in the list's order. */
  tasks: TaskView[];
  /** The ids of those the filters let through. */
  shown: ReadonlySet<string>;
  counts: { status: LiveTaskStatus; count: number }[];
  status: StatusFilter;
  onStatus: (status: StatusFilter) => void;
  /** The calendar's day, said as "Wed 3 Dec", or null. */
  day: string | null;
  onClearDay: () => void;
  now: number;
  featureTitle: Map<string, string>;
  onOpenTask: (taskId: string) => void;
  onOpenBoard: () => void;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
          <Text
            accessibilityRole="header"
            aria-level={2}
            style={{
              fontFamily: fonts.extraBold,
              fontSize: 20,
              letterSpacing: -0.4,
              color: c.text,
            }}
          >
            Assigned to me
          </Text>
          <Text style={{ ...webType.small, color: c.muted }}>{total}</Text>
        </View>
        <TextLink label="Open the Board" icon="arrow-forward" onPress={onOpenBoard} />
      </View>

      {total > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <SlidingTabs<StatusFilter>
            variant="pills"
            label="Show tasks by status"
            value={status}
            onChange={onStatus}
            tabs={[
              { value: "all", label: "All", count: total },
              ...counts.map((entry) => ({
                value: entry.status,
                label: TASK_STATUS_LABELS[entry.status],
                count: entry.count,
              })),
            ]}
          />
          {day !== null ? <DayChip label={day} onClear={onClearDay} /> : null}
        </View>
      ) : null}

      {total === 0 ? (
        <Text
          style={{ ...webType.body, color: c.muted, paddingHorizontal: 12, paddingVertical: 20 }}
        >
          Nothing assigned to you yet. Tasks an admin gives you show up here.
        </Text>
      ) : null}
      {total > 0 && shown.size === 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
          <Text style={{ ...webType.body, color: c.muted }}>
            {day !== null ? `None of these is due ${day}.` : "No tasks match."}
          </Text>
          <TextLink
            label="Show all"
            role="button"
            onPress={() => {
              onStatus("all");
              onClearDay();
            }}
          />
        </View>
      ) : null}
      {total > 0 ? (
        <View>
          {tasks.map((task) => (
            <Row
              key={task._id}
              c={c}
              hidden={!shown.has(task._id)}
              task={task}
              now={now}
              featureTitle={featureTitle.get(task.featureId)}
              onOpen={() => onOpenTask(task._id)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A small text link: underlined while hovered or focused, an optional arrow that nudges along.
 * `button` when it changes something on the page rather than going somewhere.
 */
export function TextLink({
  label,
  icon,
  role = "link",
  onPress,
}: {
  label: string;
  icon?: "arrow-forward";
  role?: "link" | "button";
  onPress: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const arrow = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(arrow, { x: lit ? 3 : 0 }, 0.25);
  return (
    <Pressable
      accessibilityRole={role}
      onPress={onPress}
      {...(role === "link" ? pressOnEnter(onPress) : {})}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={6}
      style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
    >
      <Text
        style={{
          ...webType.small,
          fontWeight: "600",
          color: c.text,
          textDecorationLine: lit ? "underline" : "none",
        }}
      >
        {label}
      </Text>
      {icon !== undefined ? (
        <View ref={arrow}>
          <Ionicons name={icon} size={14} color={c.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** The calendar's day as a lime chip; its ✕ clears it. */
function DayChip({ label, onClear }: { label: string; onClear: () => void }): JSX.Element {
  const chip = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(chip);
  return (
    <Pressable
      ref={chip}
      accessibilityRole="button"
      accessibilityLabel={`Due ${label}. Show every day`}
      onPress={onClear}
      {...press}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        paddingLeft: 14,
        paddingRight: 10,
        paddingVertical: 7,
        backgroundColor: colors.lime,
      }}
    >
      <Text style={{ ...webType.small, fontWeight: "600", color: colors.ink }}>Due {label}</Text>
      <Ionicons name="close" size={15} color={colors.ink} />
    </Pressable>
  );
}

function Row({
  c,
  hidden,
  task,
  now,
  featureTitle,
  onOpen,
}: {
  /** The page's colours, read once by the list (a hook per row adds up). */
  c: PageColors;
  /** Filtered out: kept on the page, out of sight and out of the Tab order. */
  hidden: boolean;
  task: TaskView;
  now: number;
  featureTitle: string | undefined;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const wash = useRef<ComponentRef<typeof View>>(null);
  const arrow = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(wash, { opacity: active ? 1 : 0 }, 0.2);
  useTweenTo(arrow, { opacity: active ? 1 : 0, x: active ? 0 : -6 }, 0.22);

  const sticker = STATUS_COLORS[task.status];
  const days = task.deadline === undefined ? null : calendarDaysBetween(now, task.deadline);
  const late = days !== null && days < 0 && task.status !== "verified";
  const due =
    task.status === "verified"
      ? "Verified"
      : task.deadline === undefined
        ? "No deadline"
        : relativeDay(task.deadline, now);
  const percent = task.status === "verified" ? 100 : clampPercent(task.progress);
  const urgent = task.priority === "urgent";

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${task.title}${featureTitle !== undefined ? `, ${featureTitle}` : ""}. ${TASK_KIND_LABELS[task.kind]}, ${TASK_PRIORITY_LABELS[task.priority]} priority. ${TASK_STATUS_LABELS[task.status]}, ${percent}% done, ${task.deadline === undefined || task.status === "verified" ? due : `due ${formatDeadline(task.deadline, now)} (${due})`}`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        display: hidden ? "none" : "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 14,
        overflow: "hidden",
      }}
    >
      <View
        ref={wash}
        style={[StyleSheet.absoluteFill, { opacity: 0, backgroundColor: c.panelRaised }]}
      />
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: sticker.fill,
          borderWidth: 1,
          borderColor: c.hairline,
        }}
      >
        <Ionicons name={KIND_ICONS[task.kind]} size={22} color={sticker.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "600", color: c.text }}>
          {task.title}
        </Text>
        <Text numberOfLines={1} style={{ ...webType.small, color: c.muted }}>
          {featureTitle !== undefined ? `${featureTitle} · ` : ""}
          {TASK_KIND_LABELS[task.kind]} ·{" "}
          <Text style={urgent ? { color: c.danger, fontWeight: "700" } : undefined}>
            {TASK_PRIORITY_LABELS[task.priority]}
          </Text>
        </Text>
      </View>
      <View style={{ width: COLUMNS.status, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sticker.fill }} />
        <Text numberOfLines={1} style={{ ...webType.small, color: c.text, flexShrink: 1 }}>
          {TASK_STATUS_LABELS[task.status]}
        </Text>
      </View>
      <View style={{ width: COLUMNS.progress, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            flex: 1,
            height: 5,
            borderRadius: 999,
            backgroundColor: c.panelHigh,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: `${percent}%`,
              height: "100%",
              borderRadius: 999,
              backgroundColor: c.text,
            }}
          />
        </View>
        <Text style={{ ...webType.tiny, width: 32, textAlign: "right", color: c.muted }}>
          {percent}%
        </Text>
      </View>
      <Text
        numberOfLines={1}
        style={{
          ...webType.small,
          width: COLUMNS.due,
          textAlign: "right",
          fontWeight: late || days === 0 || days === 1 ? "700" : "400",
          color: late ? c.danger : c.text,
        }}
      >
        {due.charAt(0).toUpperCase() + due.slice(1)}
      </Text>
      <View ref={arrow} style={{ width: 16, opacity: 0 }}>
        <Ionicons name="arrow-forward" size={15} color={c.text} />
      </View>
    </Pressable>
  );
}
