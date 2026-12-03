import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import type { TaskView } from "@convex/lib/views";

import { isOverdue } from "@/components/board/board-stats";
import { colors, fonts, STATUS_COLORS } from "@/components/ui/theme";
import { TASK_KIND_LABELS, TASK_STATUS_LABELS } from "@/constants/labels";

import { useHoverLift, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { dueLine } from "./person-data";
import { CardTitle } from "./person-parts";

/** The pastels the cards take in turn (the Polysure pin's yellow, lavender and lime first). */
const CARD_FILLS = [
  colors.yellow,
  colors.lavender,
  colors.lime,
  colors.sky,
  colors.peach,
  colors.pink,
] as const;

const GAP = 14;

/**
 * "Their tasks", after the Polysure pin's pastel cards: a card per task with its title and kind,
 * its progress in large type, its status and deadline (a black chip when late), and a round black
 * arrow; the card lifts on hover and opens the task. `columns` keeps the cards one size in a grid.
 */
export function TaskCards({
  owns,
  title,
  columns,
  picked,
  now,
  onPick,
  onFocusPick,
  onOpen,
}: {
  owns: TaskView[];
  /** "Their tasks", or "Your tasks" on your own page. */
  title: string;
  columns: number;
  picked: string | null;
  now: number;
  onPick: (taskId: string | null) => void;
  /** The card with the keyboard on it (kept apart from the mouse's). */
  onFocusPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  return (
    <View style={{ gap: 12 }}>
      <CardTitle title={title} detail={String(owns.length)} />
      <View role="list" style={{ flexDirection: "row", flexWrap: "wrap", margin: -GAP / 2 }}>
        {owns.map((task, index) => (
          <View
            key={task._id}
            role="listitem"
            style={{ width: `${100 / columns}%`, padding: GAP / 2 }}
          >
            <TaskCard
              task={task}
              index={index}
              picked={picked === task._id}
              now={now}
              onPick={onPick}
              onFocusPick={onFocusPick}
              onOpen={onOpen}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function TaskCard({
  task,
  index,
  picked,
  now,
  onPick,
  onFocusPick,
  onOpen,
}: {
  task: TaskView;
  index: number;
  picked: boolean;
  now: number;
  onPick: (taskId: string | null) => void;
  onFocusPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  // Its colour is settled when it first shows, so a live reorder doesn't swap the cards' colours.
  const [fill] = useState(CARD_FILLS[index % CARD_FILLS.length]);
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const arrow = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(card);
  const lifted = hovered || focused || picked;
  useHoverLift(card, lifted, {
    y: -4,
    shadow: { rest: "0 0 0 rgba(0,0,0,0)", lifted: "0 14px 30px rgba(0,0,0,0.2)" },
  });
  useTweenTo(arrow, { rotation: hovered || focused ? -45 : 0 }, 0.25);
  const verified = task.status === "verified";
  const percent = verified ? 100 : Math.max(0, Math.min(100, Math.round(task.progress)));
  const due = dueLine(task, now);
  const late = isOverdue(task, now);
  const status = STATUS_COLORS[task.status];

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${task.title}, ${TASK_KIND_LABELS[task.kind]}. ${TASK_STATUS_LABELS[task.status]}, ${percent} percent. ${due}. Opens the task`}
      onPress={() => onOpen(task._id)}
      {...pressOnEnter(() => onOpen(task._id))}
      onHoverIn={() => {
        hover.onHoverIn();
        onPick(task._id);
      }}
      onHoverOut={() => {
        hover.onHoverOut();
        onPick(null);
      }}
      onFocus={() => {
        setFocused(true);
        onFocusPick(task._id);
      }}
      onBlur={() => {
        setFocused(false);
        onFocusPick(null);
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={{ borderRadius: 22, backgroundColor: fill, padding: 16, gap: 14, minHeight: 176 }}
    >
      <Text
        numberOfLines={3}
        style={{
          ...webType.body,
          fontSize: 15,
          lineHeight: 20,
          fontWeight: "700",
          color: colors.ink,
        }}
      >
        {task.title}{" "}
        <Text style={{ fontWeight: "500", color: "rgba(17,17,17,0.72)" }}>
          ({TASK_KIND_LABELS[task.kind]})
        </Text>
      </Text>
      <View style={{ gap: 2 }}>
        <Text style={{ ...webType.tiny, color: "rgba(17,17,17,0.72)" }}>Progress</Text>
        <Text
          style={{
            fontFamily: fonts.extraBold,
            fontSize: 30,
            lineHeight: 34,
            letterSpacing: -1,
            color: colors.ink,
          }}
        >
          {percent}%
        </Text>
      </View>
      <View
        style={{
          marginTop: "auto",
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View style={{ gap: 6, alignItems: "flex-start", flexShrink: 1 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
              backgroundColor: "rgba(255,255,255,0.6)",
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: status.fill,
                borderWidth: status.fill === fill ? 1 : 0,
                borderColor: colors.ink,
              }}
            />
            <Text style={{ ...webType.tiny, fontSize: 11, fontWeight: "600", color: colors.ink }}>
              {TASK_STATUS_LABELS[task.status]}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={[
              { ...webType.tiny, fontSize: 11, fontWeight: "600", color: colors.ink },
              late
                ? {
                    color: colors.white,
                    backgroundColor: colors.ink,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    overflow: "hidden",
                  }
                : null,
            ]}
          >
            {due}
          </Text>
        </View>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 999,
            backgroundColor: colors.ink,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <View ref={arrow}>
            <Ionicons name="arrow-forward" size={17} color={colors.white} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}
