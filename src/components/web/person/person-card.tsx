import { useId, useRef, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { initials } from "@/components/task/people-cards";
import { colors, fonts, usePageColors } from "@/components/ui/theme";

import { useHoverLift, usePulse } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

/**
 * The person, after the Crextio pin's photo card: a tall card in their own colour (the same as
 * their avatar everywhere) with their initials large where the photo would be, their role on the
 * feature in a frosted chip, and their name, title and when they were last active. A deactivated
 * person's card is grey.
 */
export function PersonCard({
  name,
  title,
  role,
  fill,
  active,
  here,
  isActive,
}: {
  name: string;
  title: string;
  role: string;
  fill: string;
  /** "Active 2 h ago"; null when unknown (they never changed anything). */
  active: string | null;
  /** Active in the last few minutes: the dot pulses. */
  here: boolean;
  isActive: boolean;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, hovered, { y: -3 });
  const shade = `person-shade-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // Ink on their pastel; the theme's text on a deactivated person's grey (muted would fail 4.5:1
  // there), the initials alone dimmed.
  const ink = isActive ? colors.ink : c.text;

  return (
    // A Pressable only for its hover (it lifts a little); its words are read as they are.
    <Pressable
      ref={card}
      accessible={false}
      focusable={false}
      tabIndex={-1}
      {...hover}
      style={{
        width: 262,
        minHeight: 290,
        borderRadius: 26,
        overflow: "hidden",
        backgroundColor: isActive ? fill : c.panelHigh,
        padding: 16,
        justifyContent: "space-between",
      }}
    >
      <View aria-hidden style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.45" stopColor="#000" stopOpacity={0} />
              <Stop offset="1" stopColor="#000" stopOpacity={isActive ? 0.2 : 0.08} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${shade})`} />
        </Svg>
      </View>
      <View
        aria-hidden
        style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}
      >
        <Text
          style={{
            fontFamily: fonts.black,
            fontSize: 118,
            lineHeight: 130,
            letterSpacing: -6,
            marginTop: -36,
            color: isActive ? colors.ink : c.muted,
            opacity: isActive ? 0.88 : 0.6,
          }}
        >
          {initials(name)}
        </Text>
      </View>

      <View style={{ flexDirection: "row" }}>
        <Glass label={role} />
      </View>
      <View style={{ gap: 10, alignItems: "flex-start" }}>
        <View style={{ gap: 2 }}>
          <Text style={{ ...webType.body, fontSize: 17, fontWeight: "700", color: ink }}>
            {name}
          </Text>
          {title !== "" ? (
            <Text
              style={{
                ...webType.tiny,
                fontWeight: "500",
                color: ink,
                opacity: isActive ? 0.8 : 1,
              }}
            >
              {title}
            </Text>
          ) : null}
        </View>
        {!isActive ? (
          <Glass label="Deactivated" />
        ) : active !== null ? (
          <Glass label={active} dot={here ? "pulse" : "still"} />
        ) : null}
      </View>
    </Pressable>
  );
}

/** A frosted chip on the card (the Crextio pin's "$1,200"), with a green dot when it's news. */
function Glass({ label, dot }: { label: string; dot?: "pulse" | "still" }): JSX.Element {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        paddingHorizontal: 11,
        paddingVertical: 6,
        backgroundColor: "rgba(255,255,255,0.6)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.75)",
      }}
    >
      {dot !== undefined ? <Dot key={dot} pulse={dot === "pulse"} /> : null}
      <Text numberOfLines={1} style={{ ...webType.tiny, fontWeight: "600", color: colors.ink }}>
        {label}
      </Text>
    </View>
  );
}

/** The green dot; with `pulse`, a ring keeps growing out of it (active in the last minutes). */
function Dot({ pulse }: { pulse: boolean }): JSX.Element {
  const ring = useRef<ComponentRef<typeof View>>(null);
  usePulse(ring);
  return (
    <View style={{ width: 8, height: 8 }}>
      {pulse ? (
        <View
          ref={ring}
          style={{
            position: "absolute",
            width: 8,
            height: 8,
            borderRadius: 999,
            backgroundColor: colors.green,
          }}
        />
      ) : null}
      <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: colors.green }} />
    </View>
  );
}
