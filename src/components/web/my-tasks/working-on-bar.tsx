import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { calendarDaysBetween, formatDeadline, relativeDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { clampPercent } from "@/components/ui/progress-bar";
import { colors, STATUS_COLORS } from "@/components/ui/theme";

import { useEnterFrom, useGrowIn, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { KIND_ICONS } from "./my-tasks-data";

/** How much room the bar takes at the page's foot, so the list's last row can scroll clear of it. */
export const WORKING_ON_BAR_SPACE = 104;

/**
 * The task you're working on, in a dark bar along the foot of the website's My Tasks, after the
 * VOXIE reference's player: the task and its feature, its progress as a scrubber with when it's
 * due, Post an update (the task page's update card, over this page) and a button to open it. The
 * bar is a sticker, dark in both themes, like the Board's "Next up" card.
 */
export function WorkingOnBar({
  task,
  featureTitle,
  now,
  onUpdate,
  onOpen,
}: {
  task: TaskView;
  featureTitle: string | undefined;
  now: number;
  onUpdate: () => void;
  onOpen: () => void;
}): JSX.Element {
  const bar = useRef<ComponentRef<typeof View>>(null);
  const fill = useRef<ComponentRef<typeof View>>(null);
  const knob = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(bar, { y: 40, opacity: 0 }, 0.55, 0.2);
  useGrowIn(fill, 0.35);
  useEnterFrom(knob, { scale: 0, opacity: 0 }, 0.35, 1.05);

  const percent = clampPercent(task.progress);
  const sticker = STATUS_COLORS[task.status];
  const late = task.deadline !== undefined && calendarDaysBetween(now, task.deadline) < 0;
  const due =
    task.deadline === undefined
      ? "No deadline"
      : late
        ? relativeDay(task.deadline, now)
        : `Due ${relativeDay(task.deadline, now)}`;

  return (
    <View style={styles.dock}>
      <View
        ref={bar}
        role="region"
        aria-label="Working on"
        style={{
          width: "100%",
          maxWidth: 1280,
          flexDirection: "row",
          alignItems: "center",
          gap: 18,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: colors.panel12,
          backgroundColor: colors.holoCard,
          paddingHorizontal: 16,
          paddingVertical: 12,
          boxShadow: "0px 14px 40px rgba(0,0,0,0.28)",
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: sticker.fill,
          }}
        >
          <Ionicons name={KIND_ICONS[task.kind]} size={22} color={sticker.ink} />
        </View>
        {/* The task's name gives way first on a narrow window, so the scrubber keeps its room. */}
        <View style={{ flexBasis: 250, flexShrink: 1, minWidth: 140, gap: 2 }}>
          <Text
            numberOfLines={1}
            style={{ ...webType.body, fontWeight: "700", color: colors.white }}
          >
            {task.title}
          </Text>
          <Text numberOfLines={1} style={{ ...webType.tiny, color: colors.ink75White }}>
            Working on{featureTitle !== undefined ? ` · ${featureTitle}` : ""}
          </Text>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`${task.title}: progress`}
          accessibilityValue={{
            min: 0,
            max: 100,
            now: percent,
            text: `${percent}% done, ${task.deadline === undefined ? due : `due ${formatDeadline(task.deadline, now)} (${relativeDay(task.deadline, now)})`}`,
          }}
          style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <Text style={{ ...webType.tiny, fontWeight: "700", color: colors.ink75White }}>
            {percent}%
          </Text>
          <View
            style={{
              flex: 1,
              height: 5,
              borderRadius: 999,
              backgroundColor: colors.panel12,
            }}
          >
            <View
              ref={fill}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${percent}%`,
                borderRadius: 999,
                backgroundColor: colors.yellow,
              }}
            />
            {/* The scrubber's knob, set down once the fill has grown to it. */}
            <View
              ref={knob}
              style={{
                position: "absolute",
                left: `${percent}%`,
                top: -4.5,
                marginLeft: -7,
                width: 14,
                height: 14,
                borderRadius: 7,
                backgroundColor: colors.white,
              }}
            />
          </View>
          <Text
            numberOfLines={1}
            style={{
              ...webType.tiny,
              fontWeight: late ? "700" : "400",
              color: late ? colors.rose : colors.ink75White,
            }}
          >
            {due.charAt(0).toUpperCase() + due.slice(1)}
          </Text>
        </View>

        <UpdateButton onPress={onUpdate} />
        <OpenButton title={task.title} onPress={onOpen} />
      </View>
    </View>
  );
}

function UpdateButton({ onPress }: { onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const wash = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(button);
  useTweenTo(wash, { opacity: hovered || focused ? 1 : 0 }, 0.2);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 9,
        backgroundColor: colors.white,
        overflow: "hidden",
      }}
    >
      <View
        ref={wash}
        style={[StyleSheet.absoluteFill, { opacity: 0, backgroundColor: "rgba(17,17,17,0.1)" }]}
      />
      <Ionicons name="pulse-outline" size={16} color={colors.ink} />
      <Text style={{ ...webType.small, fontWeight: "700", color: colors.ink }}>Post an update</Text>
    </Pressable>
  );
}

function OpenButton({ title, onPress }: { title: string; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(button);
  useTweenTo(
    button,
    { backgroundColor: hovered || focused ? colors.panel12 : "rgba(255,255,255,0)" },
    0.2
  );
  return (
    <Pressable
      ref={button}
      accessibilityRole="link"
      accessibilityLabel={`Open ${title}`}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: colors.panel12,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name="open-outline" size={17} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Pinned to the foot of the page, over its content; only the bar itself takes clicks.
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 18,
    paddingHorizontal: 36,
    alignItems: "center",
    pointerEvents: "box-none",
  },
});
