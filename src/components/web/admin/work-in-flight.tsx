import { useId, useRef, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";

import { plural } from "@/components/board/board-stats";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";

import { useHoverLift } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import type { FlightBand } from "./admin-data";

/**
 * "Work in flight", after the Crextio pin's row of progress pills: the unshipped features' tasks
 * as one row of pills, each as long as its share, from to do to verified, its label above it.
 * Screen readers hear the row as one sentence.
 */
export function WorkInFlight({
  bands,
  total,
  features,
}: {
  bands: { band: FlightBand; count: number }[];
  total: number;
  features: number;
}): JSX.Element {
  const c = usePageColors();
  const summary =
    total === 0
      ? "Work in flight: nothing yet."
      : `Work in flight, ${plural(total, "task")}: ${bands
          .map((entry) => `${entry.count} ${entry.band.label.toLowerCase()}`)
          .join(", ")}.`;
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}
      >
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ ...webType.heading, color: c.text }}
        >
          Work in flight
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>
          {total === 0
            ? "Nothing in the works yet"
            : `${plural(total, "task")} across ${plural(features, "feature")}`}
        </Text>
      </View>
      {total > 0 ? (
        // One described picture for screen readers (a label on a plain block isn't read).
        <View
          role="img"
          aria-label={summary}
          style={{ flexDirection: "row", gap: 6, marginTop: 20 }}
        >
          {bands.map((entry) => (
            <Band key={entry.band.key} c={c} band={entry.band} count={entry.count} total={total} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A band's pill: its colour by where the work is (verified ones striped, like the reference). */
function Band({
  c,
  band,
  count,
  total,
}: {
  c: PageColors;
  band: FlightBand;
  count: number;
  total: number;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(pill, hovered, { y: -2 });
  const stripes = `stripes-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const look = lookOf(band.key, c);
  const share = count / total;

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
        minWidth: 56,
        height: 38,
        borderRadius: 999,
        justifyContent: "center",
        paddingHorizontal: 14,
        backgroundColor: look.fill,
        borderWidth: look.outline ? 1 : 0,
        borderColor: c.hairline,
        overflow: "visible",
      }}
    >
      {band.key === "verified" ? (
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
                <Rect x={0} y={0} width={6} height={12} fill={c.panelRaised} />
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
          top: -20,
          left: 4,
          right: 0,
          ...webType.tiny,
          color: c.muted,
        }}
      >
        {band.label}
      </Text>
      <Text numberOfLines={1} style={{ ...webType.tiny, fontWeight: "700", color: look.ink }}>
        {count}
        {share >= 0.2 ? ` · ${Math.round(share * 100)}%` : ""}
      </Text>
    </Pressable>
  );
}

function lookOf(
  key: FlightBand["key"],
  c: PageColors
): { fill: string; ink: string; outline: boolean } {
  switch (key) {
    case "todo":
      return { fill: "transparent", ink: c.text, outline: true };
    case "working":
      return { fill: c.accent, ink: c.accentText, outline: false };
    case "review":
      return { fill: colors.yellow, ink: colors.ink, outline: false };
    case "blocked":
      return { fill: colors.red, ink: colors.ink, outline: false };
    case "verified":
      return { fill: "transparent", ink: c.text, outline: true };
  }
}
