import { useConvexAuth } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { colors, fonts, PAPER, usePageColors } from "@/components/ui/theme";

import { useEnterFrom, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { Dots404 } from "./dots-404";
import { HEIGHT_404, WIDTH_404 } from "./not-found-shape";
import { Space } from "./space";

/** Seconds before the page takes you back by itself (the reference's "after 10 seconds"). */
const COUNTDOWN = 10;
/** The countdown starts once its sentence has faded in (so it's seen from 10). */
const COUNT_FROM = 1.8;
const CLEAR = "rgba(127,127,127,0)";

/**
 * Any address that doesn't exist, on a computer (after the user's "404 in space" reference): the
 * theme's page as a night sky with twinkling stars, a planet's dotted edge glowing along the
 * bottom, and one lost dot drifting on the left; on the right "Oops!", the 404 in the wordmark's
 * dots (missing the lost one), a line that counts down to taking you back, an outlined button to
 * go back now, and "Stay here" to stop the countdown. Signed in it goes to the Board, signed out
 * to sign in. The countdown runs only while the tab is showing, and any key press stops it (so
 * someone moving through by keyboard is never rushed); screen readers hear it once. `staying` is
 * held by the route, so it lasts if the window narrows to the phone page and back. The phone
 * keeps its own page (app/+not-found.tsx).
 */
export function WebNotFound({
  staying,
  onStay,
}: {
  staying: boolean;
  onStay: () => void;
}): JSX.Element {
  const c = usePageColors();
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const { height } = useWindowDimensions();
  const [left, setLeft] = useState(COUNTDOWN);
  const [started, setStarted] = useState(false);
  const [showing, setShowing] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible"
  );
  const goButton = useRef<ComponentRef<typeof Pressable>>(null);
  const oops = useRef<ComponentRef<typeof View>>(null);
  const line = useRef<ComponentRef<typeof View>>(null);
  const actions = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(oops, { opacity: 0, y: 8 }, 0.6, 0.9);
  useEnterFrom(line, { opacity: 0 }, 0.6, 1.1);
  useEnterFrom(actions, { opacity: 0 }, 0.6, 1.3);

  const where = isAuthenticated ? "the Board" : "sign in";
  const goBack = () => router.replace(isAuthenticated ? "/" : "/sign-in");

  // The countdown waits for its sentence, pauses while the tab is hidden, and stops for good on
  // "Stay here" or any key press.
  useEffect(() => {
    const timer = setTimeout(() => setStarted(true), COUNT_FROM * 1000);
    const onVisibility = () => setShowing(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  useEffect(() => {
    if (staying) return;
    document.addEventListener("keydown", onStay);
    return () => document.removeEventListener("keydown", onStay);
  }, [staying, onStay]);
  useEffect(() => {
    if (staying || !started || !showing) return;
    const timer = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [staying, started, showing]);
  useEffect(() => {
    if (!staying && left === 0) router.replace(isAuthenticated ? "/" : "/sign-in");
  }, [left, staying, isAuthenticated, router]);

  const stay = () => {
    onStay();
    // "Stay here" goes away: the keyboard moves on to the button that's left.
    goButton.current?.focus();
  };

  // Said once to screen readers when the countdown starts, and once when it stops.
  const status = staying
    ? "Countdown stopped. You can stay on this page."
    : started
      ? `You'll be taken back to ${where} in ${COUNTDOWN} seconds unless you choose Stay here.`
      : "";

  return (
    <View style={{ flex: 1, backgroundColor: c.page, overflow: "hidden" }}>
      <Space dark={c.scheme === "dark"} />
      <Text role="status" aria-live="polite" style={styles.unseen}>
        {status}
      </Text>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingLeft: "54%",
          paddingRight: 32,
          paddingTop: 48,
          // Above the planet's edge, which takes the bottom fifth.
          paddingBottom: Math.round(height * 0.2) + 24,
        }}
      >
        <View style={{ maxWidth: 420, gap: 18 }}>
          <View ref={oops}>
            <Text
              accessibilityRole="header"
              aria-level={1}
              aria-label="Oops! Page not found"
              style={{
                fontFamily: fonts.medium,
                fontSize: 34,
                lineHeight: 40,
                letterSpacing: -0.5,
                color: c.text,
              }}
            >
              Oops!
            </Text>
          </View>
          <View style={{ width: WIDTH_404, height: HEIGHT_404, marginVertical: 4 }}>
            <Dots404 color={c.scheme === "dark" ? PAPER : colors.ink} />
          </View>
          <View ref={line} style={{ maxWidth: 340 }}>
            <Text style={{ ...webType.body, fontSize: 15, lineHeight: 23, color: c.muted }}>
              This page doesn&apos;t exist, or it has moved.
              {staying ? null : (
                <>
                  {" "}
                  Taking you back to {where} in{" "}
                  <Text style={{ fontWeight: "600", color: c.text, fontVariant: ["tabular-nums"] }}>
                    {left}
                  </Text>{" "}
                  {left === 1 ? "second" : "seconds"}.
                </>
              )}
            </Text>
          </View>
          <View ref={actions} style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
            <OutlineButton
              buttonRef={goButton}
              label={isAuthenticated ? "Back to the Board" : "Back to sign in"}
              onPress={goBack}
            />
            {staying ? null : <StayLink onPress={stay} />}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Whether a focus came from the keyboard (a click, or focus moved by the page, doesn't count). */
function keyboardFocus(event: unknown): boolean {
  const target = (event as { target?: { matches?: (selector: string) => boolean } }).target;
  return target?.matches?.(":focus-visible") ?? true;
}

/**
 * The reference's outlined pill: it fills with the text colour on hover or keyboard focus, its
 * words easing to the page colour with it; it sinks when pressed.
 */
function OutlineButton({
  buttonRef,
  label,
  onPress,
}: {
  buttonRef: React.RefObject<ComponentRef<typeof Pressable> | null>;
  label: string;
  onPress: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const words = useRef<ComponentRef<typeof Text>>(null);
  const press = usePressScale(buttonRef);
  // GSAP owns the fill and the words' colour from the first render; React gives their start.
  const [restInk] = useState(c.text);
  useTweenTo(buttonRef, { backgroundColor: active ? c.text : CLEAR }, 0.25);
  useTweenTo(words, { color: active ? c.page : c.text }, 0.25);
  return (
    <Pressable
      ref={buttonRef}
      accessibilityRole="button"
      onPress={onPress}
      onFocus={(event) => setFocused(keyboardFocus(event))}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: c.text,
        backgroundColor: CLEAR,
        paddingHorizontal: 24,
        paddingVertical: 11,
      }}
    >
      <Text
        ref={words}
        style={{ ...webType.body, fontSize: 15, fontWeight: "500", color: restInk }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** "Stay here": stops the countdown. Quiet; its words darken and underline on hover or focus. */
function StayLink({ onPress }: { onPress: () => void }): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  return (
    <Pressable
      accessibilityRole="button"
      // The website drops accessibilityHint, so what it does is in its name.
      accessibilityLabel="Stay here, and stop the countdown"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={6}
    >
      <Text
        style={{
          ...webType.small,
          fontWeight: "500",
          color: active ? c.text : c.muted,
          textDecorationLine: active ? "underline" : "none",
        }}
      >
        Stay here
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Read by screen readers, not shown.
  unseen: { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 },
});
