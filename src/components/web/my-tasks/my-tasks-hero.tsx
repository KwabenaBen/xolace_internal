import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { calendarDaysBetween, formatDeadline, relativeDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { colors, fonts, usePageColors } from "@/components/ui/theme";
import { TASK_STATUS_LABELS } from "@/constants/labels";

import { LiquidButton } from "../liquid-button";
import { useEnterFrom, useHoverLift } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { KIND_ICONS, type Headline } from "./my-tasks-data";

/** The up-next cards' colours, after the reference's three: paper, yellow, purple. */
const CARD_FILLS = [colors.pill, colors.yellow, colors.lavender] as const;
/** Quieter ink on the cards, still 4.5:1 or better on all three. */
const INK_MUTED = "rgba(17,17,17,0.72)";
/** A soft shadow that grows as a card lifts (the same shape at rest, so the two blend). */
const SHADOW = {
  rest: "0px 0px 0px rgba(0,0,0,0)",
  lifted: "0px 18px 30px rgba(0,0,0,0.2)",
};

/**
 * The top of the website's My Tasks, after the Filko dashboard the team picked: a sand banner
 * (the page's panel in dark mode) with a greeting, one big line about your week with its key words
 * under a yellow marker, and a liquid button to the next task; beside it, your next three
 * deadlines as tall numbered cards, the third running off the banner's edge like the reference's.
 */
export function MyTasksHero({
  greeting,
  line,
  next,
  now,
  featureTitle,
  action,
  compact,
  onOpenTask,
}: {
  greeting: string;
  line: Headline;
  next: TaskView[];
  now: number;
  featureTitle: Map<string, string>;
  /** The banner's button: the next task, or the Board when there's nothing to do. */
  action: { label: string; onPress: () => void };
  /** A narrower main column (a smaller window, or the side column beside it): a smaller line. */
  compact: boolean;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);

  return (
    <View
      style={{
        flexDirection: "row",
        minHeight: 300,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.scheme === "light" ? colors.cream : c.panel,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flex: 1,
          minWidth: 300,
          paddingHorizontal: 32,
          paddingVertical: 30,
          justifyContent: "space-between",
          gap: 24,
        }}
      >
        <View style={{ gap: 10 }}>
          <Text style={{ ...webType.body, fontSize: 15, fontWeight: "600", color: c.text }}>
            {greeting}
          </Text>
          <Text
            accessibilityRole="header"
            aria-level={2}
            style={{
              fontFamily: fonts.extraBold,
              fontSize: compact ? 36 : 42,
              lineHeight: compact ? 43 : 50,
              letterSpacing: compact ? -1 : -1.2,
              color: c.text,
            }}
          >
            {line.before}
            <Text
              style={{ backgroundColor: colors.yellow, color: colors.ink, paddingHorizontal: 4 }}
            >
              {line.marked}
            </Text>
            {line.after}
          </Text>
          <Text style={{ ...webType.body, color: c.muted, maxWidth: 420 }}>{line.sub}</Text>
        </View>
        <Pressable
          ref={button}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...hover}
          style={{ alignSelf: "flex-start" }}
        >
          <LiquidButton
            label={action.label}
            fill={c.accent}
            ink={c.accentText}
            active={hovered || focused}
            size={40}
          />
        </Pressable>
      </View>

      {next.length > 0 ? (
        <View
          style={{
            flexDirection: "row",
            gap: 14,
            paddingVertical: 26,
            // Three cards run off the banner's edge, like the reference's; fewer sit inside it.
            ...(next.length >= 3 ? { marginRight: -40 } : { paddingRight: 26 }),
          }}
        >
          {next.map((task, i) => (
            <UpNextCard
              key={task._id}
              index={i}
              task={task}
              now={now}
              featureTitle={featureTitle.get(task.featureId)}
              onOpen={() => onOpenTask(task._id)}
            />
          ))}
        </View>
      ) : (
        <AllClear />
      )}
    </View>
  );
}

/** One of the next three deadlines: its number, title, feature, when it's due and its kind. */
function UpNextCard({
  index,
  task,
  now,
  featureTitle,
  onOpen,
}: {
  index: number;
  task: TaskView;
  now: number;
  featureTitle: string | undefined;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, hovered || focused, { y: -8, rotate: -1.5, shadow: SHADOW });
  // The stagger is fixed when the card first appears: a card moving up a place mustn't replay it.
  const [delay] = useState(0.08 * index);
  useEnterFrom(card, { y: 28, opacity: 0 }, 0.6, delay);

  const late = task.deadline !== undefined && calendarDaysBetween(now, task.deadline) < 0;
  const due = task.deadline === undefined ? "No deadline" : relativeDay(task.deadline, now);
  const number = String(index + 1).padStart(2, "0");

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${number}: ${task.title}${featureTitle !== undefined ? `, ${featureTitle}` : ""}. ${TASK_STATUS_LABELS[task.status]}, ${task.deadline === undefined ? due : `due ${formatDeadline(task.deadline, now)} (${due})`}`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        width: 178,
        borderRadius: 18,
        padding: 16,
        justifyContent: "space-between",
        gap: 16,
        backgroundColor: CARD_FILLS[index % CARD_FILLS.length],
      }}
    >
      <View style={{ gap: 6 }}>
        <Text style={{ ...webType.small, fontWeight: "700", color: INK_MUTED }}>{number}</Text>
        <Text
          numberOfLines={4}
          style={{
            fontFamily: fonts.extraBold,
            fontSize: 21,
            lineHeight: 25,
            letterSpacing: -0.4,
            color: colors.ink,
          }}
        >
          {task.title}
        </Text>
        {featureTitle !== undefined ? (
          <Text numberOfLines={1} style={{ ...webType.tiny, color: INK_MUTED }}>
            {featureTitle}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View
          style={{
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderWidth: 1,
            borderColor: late ? colors.lateCard : colors.ink,
            backgroundColor: late ? colors.lateCard : "transparent",
          }}
        >
          <Text
            style={{ ...webType.tiny, fontWeight: "600", color: late ? colors.white : colors.ink }}
          >
            {due.charAt(0).toUpperCase() + due.slice(1)}
          </Text>
        </View>
        <Ionicons name={KIND_ICONS[task.kind]} size={50} color={colors.ink} aria-hidden />
      </View>
    </Pressable>
  );
}

/** With nothing in your hands: a green stamp card where the deadlines would be. */
function AllClear(): JSX.Element {
  const card = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(card, { y: 28, opacity: 0 }, 0.6);
  return (
    <View style={{ paddingVertical: 26, paddingRight: 26 }}>
      <View
        ref={card}
        aria-hidden
        style={{
          width: 178,
          flex: 1,
          borderRadius: 18,
          padding: 16,
          justifyContent: "space-between",
          backgroundColor: colors.green,
        }}
      >
        <Text
          style={{
            fontFamily: fonts.extraBold,
            fontSize: 21,
            lineHeight: 25,
            letterSpacing: -0.4,
            color: colors.ink,
          }}
        >
          All clear
        </Text>
        <Ionicons
          name="checkmark-done-outline"
          size={54}
          color={colors.ink}
          style={{ alignSelf: "flex-end" }}
        />
      </View>
    </View>
  );
}
