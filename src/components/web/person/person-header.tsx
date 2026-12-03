import { Ionicons } from "@expo/vector-icons";
import { useId, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

import { plural } from "@/components/board/board-stats";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { useHoverLift } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import type { WorkGroup } from "./person-data";
import type { IconName } from "./person-parts";

/**
 * The top of the website's person page, after the Crextio pin's "Welcome in": their name in large
 * type, who they are and their role on the feature (the feature's name opens it), their tasks as a
 * row of pills by where they are, and three big numbers on the right.
 */
export function PersonHeader({
  name,
  line,
  feature,
  after,
  onOpenFeature,
  split,
  isMe,
  numbers,
}: {
  name: string;
  /** "Product designer · Owner · Reviewer on" (the feature's name follows). */
  line: string;
  feature: string;
  /** After the feature's name, e.g. "· deactivated". */
  after?: string;
  onOpenFeature: () => void;
  split: { group: WorkGroup; count: number }[];
  /** On your own page the strip reads "Your 3 tasks". */
  isMe: boolean;
  /** `spoken` is what a screen reader hears ("1 task", "reviewing 2 code tasks"). */
  numbers: { value: number; label: string; spoken: string; icon: IconName }[];
}): JSX.Element {
  const c = usePageColors();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-end",
        justifyContent: "space-between",
        rowGap: 18,
        columnGap: 28,
      }}
    >
      <View style={{ flexGrow: 1, flexBasis: 420, minWidth: 0, gap: 12 }}>
        <Text
          accessibilityRole="header"
          aria-level={1}
          style={{
            fontFamily: fonts.extraBold,
            fontSize: 40,
            lineHeight: 46,
            letterSpacing: -1.2,
            color: c.text,
          }}
        >
          {name}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
          <Text style={{ ...webType.body, color: c.muted }}>{line}</Text>
          <FeatureLink c={c} title={feature} onPress={onOpenFeature} />
          {after !== undefined ? (
            <Text style={{ ...webType.body, color: c.muted }}>{after}</Text>
          ) : null}
        </View>
        {split.length > 0 ? <WorkStrip c={c} split={split} isMe={isMe} /> : null}
      </View>
      <View style={{ flexDirection: "row", gap: 28 }}>
        {numbers.map((number) => (
          <View
            key={number.label}
            // A label on a plain block is ignored by screen readers; as an image it's read.
            role="img"
            aria-label={number.spoken}
            style={{ gap: 2 }}
          >
            <Text
              style={{
                fontFamily: fonts.medium,
                fontSize: 56,
                lineHeight: 60,
                letterSpacing: -2,
                color: c.text,
              }}
            >
              {number.value}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: c.hairline,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={number.icon} size={12} color={c.muted} />
              </View>
              <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>
                {number.label}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The feature's name in the line: a link, underlined on hover or focus. */
function FeatureLink({
  c,
  title,
  onPress,
}: {
  c: PageColors;
  title: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the feature"
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={4}
    >
      <Text
        style={{
          ...webType.body,
          fontWeight: "700",
          color: c.text,
          textDecorationLine: hovered || focused ? "underline" : "none",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/**
 * Their tasks as one row of pills, each as long as its share and labelled above (the Crextio
 * pin's Interviews / Hired / Project time row): verified filled with the text colour, with a
 * reviewer yellow, in their hands striped, blocked ringed in red. Screen readers hear one sentence.
 */
function WorkStrip({
  c,
  split,
  isMe,
}: {
  c: PageColors;
  split: { group: WorkGroup; count: number }[];
  isMe: boolean;
}): JSX.Element {
  const total = split.reduce((sum, entry) => sum + entry.count, 0);
  return (
    <View
      role="img"
      aria-label={`${isMe ? "Your" : "Their"} ${plural(total, "task")}: ${split
        .map((entry) => `${entry.count} ${entry.group.label.toLowerCase()}`)
        .join(", ")}.`}
      style={{ flexDirection: "row", gap: 6, maxWidth: 640, marginTop: 22 }}
    >
      {split.map((entry) => (
        <Pill key={entry.group.key} c={c} group={entry.group} count={entry.count} />
      ))}
    </View>
  );
}

function Pill({
  c,
  group,
  count,
}: {
  c: PageColors;
  group: WorkGroup;
  count: number;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(pill, hovered, { y: -2 });
  const stripes = `work-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const look =
    group.key === "verified"
      ? { fill: c.text, ink: c.page, border: c.text }
      : group.key === "with"
        ? { fill: colors.yellow, ink: colors.ink, border: colors.yellow }
        : group.key === "hands"
          ? { fill: "transparent", ink: c.text, border: c.hairline }
          : { fill: "transparent", ink: c.danger, border: c.danger };
  return (
    // A Pressable only for its hover (it lifts a little); not a stop for the keyboard or a reader.
    <Pressable
      ref={pill}
      accessible={false}
      focusable={false}
      tabIndex={-1}
      {...hover}
      style={{
        flexGrow: count,
        flexBasis: 0,
        minWidth: 64,
        height: 34,
        borderRadius: 999,
        justifyContent: "center",
        paddingHorizontal: 14,
        backgroundColor: look.fill,
        borderWidth: group.key === "blocked" ? 1.5 : 1,
        borderColor: look.border,
        overflow: "visible",
      }}
    >
      {group.key === "hands" ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: 999, overflow: "hidden" }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern
                id={stripes}
                patternUnits="userSpaceOnUse"
                width={12}
                height={12}
                patternTransform="rotate(45)"
              >
                <Rect x={0} y={0} width={6} height={12} fill={c.panelHigh} />
              </Pattern>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${stripes})`} />
          </Svg>
        </View>
      ) : null}
      <Text
        numberOfLines={1}
        // Kept within its pill's width, so labels over narrow pills can't run into each other.
        style={{
          position: "absolute",
          top: -22,
          left: 4,
          right: 0,
          ...webType.tiny,
          color: c.muted,
        }}
      >
        {group.label}
      </Text>
      <Text style={{ ...webType.tiny, fontWeight: "700", color: look.ink }}>{count}</Text>
    </Pressable>
  );
}

/**
 * A soft light in the person's own colour behind the top of the page (the Crextio pin's warm
 * corner), fainter in dark mode. Decoration only, never in the way of a click.
 */
export function PersonGlow({ color }: { color: string }): JSX.Element {
  const c = usePageColors();
  const id = `person-glow-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const strength = c.scheme === "dark" ? 0.2 : 0.45;
  return (
    <View aria-hidden style={styles.glow}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="86" cy="-6" r="56" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={color} stopOpacity={strength} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: "absolute", top: 0, left: 0, right: 0, height: 480, pointerEvents: "none" },
});
