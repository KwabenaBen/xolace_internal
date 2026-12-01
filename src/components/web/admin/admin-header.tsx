import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { spokenDay } from "@/components/logs/log-days";
import { colors, fonts, usePageColors } from "@/components/ui/theme";

import { usePressScale, useTweenTo } from "../motion";
import { ActionButton } from "../page";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import type { QueueKind } from "./admin-data";

export type AdminStat = {
  /** Null while the page loads: shows "–". */
  count: number | null;
  label: string;
  dot: string;
  /** The queue's kind it filters to; none for a number that only tells. */
  kind?: QueueKind;
};

/**
 * The top of the website's Admin page, after the PulseTrack and Crextio pins: the date, ADMIN in
 * big bold capitals with New feature beside it, and the numbers that matter in large type, each
 * with a coloured dot. A number for a kind of decision filters the queue below to that kind.
 */
export function AdminHeader({
  today,
  stats,
  onNewFeature,
  onPick,
}: {
  today: string;
  stats: AdminStat[];
  onNewFeature: () => void;
  onPick: (kind: QueueKind) => void;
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
        columnGap: 24,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ ...webType.small, color: c.muted }}>{spokenDay(today)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: fonts.black,
              fontSize: 46,
              lineHeight: 52,
              letterSpacing: -1.4,
              textTransform: "uppercase",
              color: c.text,
            }}
          >
            Admin
          </Text>
          <ActionButton label="New feature" icon="add" onPress={onNewFeature} />
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
        {stats.map((stat) => (
          <Stat key={stat.label} stat={stat} onPick={onPick} />
        ))}
      </View>
    </View>
  );
}

function Stat({
  stat,
  onPick,
}: {
  stat: AdminStat;
  onPick: (kind: QueueKind) => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const box = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(box);
  useTweenTo(
    box,
    { backgroundColor: hovered || focused ? c.panelRaised : "rgba(127,127,127,0)" },
    0.2
  );
  const body = (
    <>
      <Text
        style={{
          fontFamily: fonts.semibold,
          fontSize: 42,
          lineHeight: 46,
          letterSpacing: -1.5,
          color: c.text,
        }}
      >
        {stat.count ?? "–"}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: stat.dot }} />
        <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>{stat.label}</Text>
      </View>
    </>
  );
  const kind = stat.kind;
  if (kind === undefined) {
    return (
      <View
        // A label on a plain block is ignored by screen readers; as an image it's read.
        role="img"
        aria-label={
          stat.count === null
            ? `${stat.label}: loading`
            : `${stat.count} ${stat.label.toLowerCase()}`
        }
        style={styles.stat}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      ref={box}
      accessibilityRole="button"
      accessibilityLabel={`${stat.count} ${stat.label.toLowerCase()}. Show them below`}
      onPress={() => onPick(kind)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={styles.stat}
    >
      {body}
    </Pressable>
  );
}

/**
 * The soft glow behind the top of the page, after the Salesforce and Crextio pins' tinted
 * backgrounds: a yellow light from the top right and a blue one from the top left, fainter in dark
 * mode. Decoration only, behind everything and never in the way of a click. Round gradients (the
 * web's SVG has no rx/ry on a gradient) on a drawing stretched to the page's width, so they come
 * out wide and soft.
 */
export function AdminGlow(): JSX.Element {
  const c = usePageColors();
  const strength = c.scheme === "dark" ? 0.12 : 0.3;
  return (
    <View aria-hidden style={styles.glow}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient
            id="admin-glow-yellow"
            cx="88"
            cy="-8"
            r="70"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={colors.yellow} stopOpacity={strength} />
            <Stop offset="1" stopColor={colors.yellow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id="admin-glow-blue"
            cx="8"
            cy="-18"
            r="62"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={colors.sky} stopOpacity={strength} />
            <Stop offset="1" stopColor={colors.sky} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#admin-glow-blue)" />
        <Rect x="0" y="0" width="100" height="100" fill="url(#admin-glow-yellow)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, gap: 2 },
  glow: { position: "absolute", top: 0, left: 0, right: 0, height: 520, pointerEvents: "none" },
});
