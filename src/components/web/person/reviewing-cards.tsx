import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { formatDeadline } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { isOverdue, plural } from "@/components/board/board-stats";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";
import { TASK_STATUS_LABELS } from "@/constants/labels";

import { useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { reviewStand } from "./person-data";
import { CardTitle } from "./person-parts";

/**
 * "Reviewing", after the Polysure pin's column of policy cards: each code task they peer-review,
 * with its status as a tag (yellow when it waits on them), its owner and deadline, and a button:
 * "Review now" when it waits on the person viewing, "Code approved" once they've approved it, else
 * "Open". The whole card opens the task (its review card is there).
 */
export function ReviewingCards({
  reviews,
  who,
  isMe,
  isActive,
  now,
  onOpen,
}: {
  reviews: TaskView[];
  /** Their first name (or "you"), for "Waiting on …". */
  who: string;
  /** The person is the one viewing: a waiting review is theirs to do. */
  isMe: boolean;
  isActive: boolean;
  now: number;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View style={{ gap: 12 }}>
      <CardTitle title="Reviewing" detail={plural(reviews.length, "code task")} />
      <View role="list" style={{ gap: 12 }}>
        {reviews.map((task) => (
          <View key={task._id} role="listitem">
            <ReviewCard
              c={c}
              task={task}
              who={who}
              isMe={isMe}
              isActive={isActive}
              now={now}
              onOpen={onOpen}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function ReviewCard({
  c,
  task,
  who,
  isMe,
  isActive,
  now,
  onOpen,
}: {
  c: PageColors;
  task: TaskView;
  who: string;
  isMe: boolean;
  isActive: boolean;
  now: number;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const active = hovered || focused;
  useHoverLift(card, active, { y: -2 });
  const [restBorder] = useState(c.hairline);
  useTweenTo(card, { borderColor: active ? c.text : c.hairline }, 0.2);
  const stand = reviewStand(task);
  const waiting = stand === "waiting" && isActive;
  const late = stand !== "approved" && isOverdue(task, now);
  const owner = task.owner?.name ?? "Nobody";
  const tag = waiting ? `Waiting on ${who}` : TASK_STATUS_LABELS[task.status];
  const button =
    waiting && isMe
      ? { label: "Review now", fill: colors.yellow, ink: colors.ink, border: colors.yellow }
      : stand === "approved"
        ? {
            label: "Code approved",
            fill: "rgba(5,208,130,0.16)",
            ink: c.text,
            border: colors.green,
          }
        : { label: "Open", fill: c.page, ink: c.text, border: c.hairline };
  const due = task.deadline === undefined ? "No deadline" : formatDeadline(task.deadline, now);

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${task.title}, ${owner}'s. ${tag}. Due ${due}${late ? ", late" : ""}. ${
        button.label === "Open" ? "Opens the task" : `${button.label}: opens the task`
      }`}
      onPress={() => onOpen(task._id)}
      {...pressOnEnter(() => onOpen(task._id))}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        borderRadius: 20,
        borderWidth: 1,
        borderColor: restBorder,
        backgroundColor: c.panel,
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 10,
      }}
    >
      <Text
        numberOfLines={2}
        style={{ ...webType.body, fontSize: 15, fontWeight: "600", color: c.text }}
      >
        {task.title}
      </Text>
      <View
        style={{
          alignSelf: "flex-start",
          borderRadius: 8,
          paddingHorizontal: 8,
          paddingVertical: 3,
          backgroundColor: waiting ? colors.yellow : c.panelHigh,
        }}
      >
        <Text
          style={{
            ...webType.tiny,
            fontSize: 11,
            fontWeight: "600",
            color: waiting ? colors.ink : c.text,
          }}
        >
          {tag}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <Fact c={c} label="Owner" value={owner} />
        <Fact c={c} label="Due" value={due} late={late} />
        <View
          style={{
            borderRadius: 10,
            borderWidth: 1,
            borderColor: button.border,
            backgroundColor: button.fill,
            paddingHorizontal: 12,
            paddingVertical: 7,
          }}
        >
          <Text style={{ ...webType.tiny, fontWeight: "700", color: button.ink }}>
            {button.label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function Fact({
  c,
  label,
  value,
  late = false,
}: {
  c: PageColors;
  label: string;
  value: string;
  late?: boolean;
}): JSX.Element {
  return (
    <View style={{ gap: 3, flexShrink: 1 }}>
      <Text style={{ ...webType.tiny, color: c.muted }}>{label}</Text>
      <Text
        numberOfLines={1}
        style={{ ...webType.tiny, fontWeight: "600", color: late ? c.danger : c.text }}
      >
        {value}
      </Text>
    </View>
  );
}
