import { useId, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { colors, fonts } from "@/components/ui/theme";
import { chooseTheme, useIsDarkTheme } from "@/lib/theme-preference";

import { usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnSpace, webType } from "../web-theme";

/** The scene's colours by day and by night: a sky, a sun that becomes a moon, clay hills. */
const SCENE = {
  day: {
    orb: "#ffc53d",
    hills: ["#f2b8a0", "#e9a589", "#d98d74"],
    label: "rgba(255,255,255,0.78)",
    ink: colors.ink,
    track: "#cfc8b8",
    ring: colors.ink,
  },
  night: {
    orb: "#e4e8ff",
    hills: ["#3a2f6b", "#2f2660", "#241e4f"],
    label: "rgba(0,0,0,0.45)",
    ink: colors.white,
    track: "#22c55e",
    ring: colors.white,
  },
} as const;
const HEIGHT = 190;
const STARS = [
  { left: 30, top: 30 },
  { left: 92, top: 18 },
  { left: 196, top: 40 },
  { left: 248, top: 22 },
  { left: 150, top: 64 },
] as const;

/**
 * The Dark mode switch as the Clay Relight block's hero (the phone's Settings): a little clay
 * scene that is relit when you switch: noon (a warm sky, the sun, peach hills) eases to night (a
 * deep sky, stars, a moon gliding across, violet hills). The whole card is the switch. The choice
 * is Cadence's theme on this device, as on the phone.
 */
export function RelightCard(): JSX.Element {
  const isDark = useIsDarkTheme();
  // Each scene its own gradient ids: two can be mounted at once (a page under another), and a
  // gradient in a hidden page doesn't paint for the one on show.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const look = isDark ? SCENE.night : SCENE.day;
  // GSAP owns these once on screen; React only gives the first values.
  const [first] = useState(() => look);
  const [firstDark] = useState(isDark);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const night = useRef<ComponentRef<typeof View>>(null);
  const stars = useRef<ComponentRef<typeof View>>(null);
  const orb = useRef<ComponentRef<typeof View>>(null);
  const bite = useRef<ComponentRef<typeof View>>(null);
  const hillA = useRef<ComponentRef<typeof View>>(null);
  const hillB = useRef<ComponentRef<typeof View>>(null);
  const hillC = useRef<ComponentRef<typeof View>>(null);
  const label = useRef<ComponentRef<typeof View>>(null);
  const track = useRef<ComponentRef<typeof View>>(null);
  const knob = useRef<ComponentRef<typeof View>>(null);
  const ring = useRef<ComponentRef<typeof View>>(null);
  const title = useRef<ComponentRef<typeof Text>>(null);
  const line = useRef<ComponentRef<typeof Text>>(null);
  const press = usePressScale(card);
  const slow = 0.9;
  useTweenTo(night, { opacity: isDark ? 1 : 0 }, slow);
  useTweenTo(stars, { opacity: isDark ? 0.9 : 0 }, slow);
  useTweenTo(orb, { x: isDark ? 70 : 0, y: isDark ? 6 : 0, backgroundColor: look.orb }, slow);
  useTweenTo(bite, { opacity: isDark ? 1 : 0 }, slow);
  useTweenTo(hillA, { backgroundColor: look.hills[0] }, slow);
  useTweenTo(hillB, { backgroundColor: look.hills[1] }, slow);
  useTweenTo(hillC, { backgroundColor: look.hills[2] }, slow);
  useTweenTo(label, { backgroundColor: look.label }, slow);
  useTweenTo(track, { backgroundColor: look.track }, 0.35);
  useTweenTo(knob, { x: isDark ? 18 : 0 }, 0.35);
  useTweenTo(ring, { opacity: hovered || focused ? 1 : 0, borderColor: look.ring }, 0.25);
  // The label's words ease with its background, so they never sit unreadable on it mid-change.
  useTweenTo(title, { color: look.ink }, slow);
  useTweenTo(line, { color: look.ink }, slow);
  const toggle = () => chooseTheme(isDark ? "light" : "dark");

  return (
    <Pressable
      ref={card}
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      accessibilityHint="Cadence's colours on this device"
      accessibilityState={{ checked: isDark }}
      aria-checked={isDark}
      onPress={toggle}
      {...pressOnSpace(toggle)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      {...press}
      style={{ height: HEIGHT, borderRadius: 24, overflow: "hidden" }}
    >
      <Sky id={`day-${uid}`} top="#ffd98a" middle="#ffeed2" bottom="#f7e7cf" />
      <View ref={night} style={[StyleSheet.absoluteFill, { opacity: firstDark ? 1 : 0 }]}>
        <Sky id={`night-${uid}`} top="#0d1440" middle="#23215a" bottom="#2c2350" />
      </View>
      <View ref={stars} style={[StyleSheet.absoluteFill, { opacity: firstDark ? 0.9 : 0 }]}>
        {STARS.map((star) => (
          <View
            key={`${star.left}-${star.top}`}
            style={{
              position: "absolute",
              left: star.left,
              top: star.top,
              width: 3,
              height: 3,
              borderRadius: 2,
              backgroundColor: colors.white,
            }}
          />
        ))}
      </View>
      <View
        ref={orb}
        style={{
          position: "absolute",
          left: "50%",
          marginLeft: -27,
          top: 30,
          width: 54,
          height: 54,
          borderRadius: 27,
          overflow: "hidden",
          backgroundColor: first.orb,
          boxShadow: "0px 0px 36px rgba(255,214,120,0.55)",
          transform: [{ translateX: firstDark ? 70 : 0 }, { translateY: firstDark ? 6 : 0 }],
        }}
      >
        {/* The moon's shadowed side: a circle of night sky over the disc. */}
        <View
          ref={bite}
          style={{
            position: "absolute",
            left: 18,
            top: -8,
            width: 54,
            height: 54,
            borderRadius: 27,
            backgroundColor: "#1c1a52",
            opacity: firstDark ? 1 : 0,
          }}
        />
      </View>
      <Hill refTo={hillA} fill={first.hills[0]} style={{ left: -40, width: 260, height: 140 }} />
      <Hill refTo={hillB} fill={first.hills[1]} style={{ right: -60, width: 300, height: 150 }} />
      <Hill
        refTo={hillC}
        fill={first.hills[2]}
        style={{ left: 80, width: 220, height: 110, bottom: -56 }}
      />

      <View
        ref={label}
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          bottom: 14,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          borderRadius: 16,
          paddingHorizontal: 12,
          paddingVertical: 10,
          backgroundColor: first.label,
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text ref={title} style={{ fontFamily: fonts.extraBold, fontSize: 15, color: first.ink }}>
            Dark mode
          </Text>
          <Text ref={line} style={{ ...webType.tiny, color: first.ink, opacity: 0.75 }}>
            {isDark ? "On · Cadence in night colours" : "Off · Cadence in day colours"}
          </Text>
        </View>
        <View
          ref={track}
          style={{
            width: 46,
            height: 28,
            borderRadius: 14,
            padding: 3,
            backgroundColor: first.track,
          }}
        >
          <View
            ref={knob}
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.white,
              boxShadow: "0px 2px 6px rgba(0,0,0,0.25)",
              transform: [{ translateX: firstDark ? 18 : 0 }],
            }}
          />
        </View>
      </View>
      {/* Hover and focus: a ring inside the card's edge. */}
      <View
        ref={ring}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 24, borderWidth: 2, borderColor: first.ring, opacity: 0 },
        ]}
      />
    </Pressable>
  );
}

function Sky({
  id,
  top,
  middle,
  bottom,
}: {
  id: string;
  top: string;
  middle: string;
  bottom: string;
}): JSX.Element {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" aria-hidden>
      <Defs>
        <LinearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.55" stopColor={middle} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#sky-${id})`} />
    </Svg>
  );
}

function Hill({
  refTo,
  fill,
  style,
}: {
  refTo: { current: ComponentRef<typeof View> | null };
  fill: string;
  style: { left?: number; right?: number; width: number; height: number; bottom?: number };
}): JSX.Element {
  return (
    <View
      ref={refTo}
      style={{
        position: "absolute",
        bottom: -40,
        borderRadius: 999,
        backgroundColor: fill,
        ...style,
      }}
    />
  );
}
