import { useEffect, useId, useRef, useState, type JSX, type ComponentRef, type Ref } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { colors, fonts, usePageColors } from "@/components/ui/theme";

import {
  useEnterFrom,
  useHoverLift,
  usePressScale,
  useTweenTo,
  useWebReducedMotion,
} from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

/**
 * The signed-out pages' pieces on a computer, after the user's "Stated" login clip: plain
 * rounded fields (an example inside until you type; then the field's name, small, at its top), a
 * green gradient button, a quiet second button, and small links. Each grows in from its middle
 * when its turn comes (`at`, in seconds).
 */

export const FIELD_HEIGHT = 44;
const RADIUS = 10;
/** Cadence's green deepening to teal (the clip's teal Enter), with dark green ink (8:1). */
const GREEN_FROM = colors.green;
const GREEN_TO = "#12B39A";
const GREEN_INK = "#06281E";

export type FieldSpec = {
  /** The field's name: read by screen readers, and shown small once something is typed. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
} & Pick<
  TextInputProps,
  "secureTextEntry" | "autoComplete" | "autoCapitalize" | "keyboardType" | "textContentType"
>;

/** Grows the element in from its middle at `at` seconds, its contents fading in just after. */
function useGrowFromMiddle(at: number) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const inside = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(box, { scaleX: 0 }, 0.5, at);
  useEnterFrom(inside, { opacity: 0 }, 0.3, at + 0.25);
  return { box, inside };
}

/**
 * A field, its words centred: an example inside until something's typed, then its name small at
 * the top (so a filled-in form still says which field is which); a soft edge when it has focus.
 * Enter keeps the focus here (the page moves it on or sends the form).
 */
export function AuthField({
  spec,
  at,
  inputRef,
  last,
  onSubmit,
}: {
  spec: FieldSpec;
  at: number;
  inputRef: Ref<ComponentRef<typeof TextInput>>;
  last: boolean;
  onSubmit: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const { box, inside } = useGrowFromMiddle(at);
  // GSAP owns the fill from the first render; React gives only its start.
  const [restFill] = useState(c.panelRaised);
  useTweenTo(box, { backgroundColor: hovered && !focused ? c.panelHigh : c.panelRaised }, 0.2);
  const {
    label,
    value,
    onChangeText,
    placeholder,
    secureTextEntry,
    autoComplete,
    autoCapitalize,
    keyboardType,
    textContentType,
  } = spec;

  return (
    // A Pressable only for its hover; the field inside is the stop for the keyboard (on the web a
    // Pressable is a Tab stop unless its tabIndex says otherwise).
    <Pressable
      ref={box}
      accessible={false}
      focusable={false}
      tabIndex={-1}
      {...hover}
      style={{
        height: FIELD_HEIGHT,
        borderRadius: RADIUS,
        borderWidth: 1,
        borderColor: focused ? c.muted : "transparent",
        backgroundColor: restFill,
        justifyContent: "center",
      }}
    >
      <View ref={inside} style={{ flex: 1 }}>
        {value !== "" ? (
          <Text
            aria-hidden
            style={{
              position: "absolute",
              top: 4,
              left: 0,
              right: 0,
              textAlign: "center",
              fontSize: 10,
              lineHeight: 12,
              fontWeight: "600",
              fontFamily: webType.tiny.fontFamily,
              color: c.muted,
            }}
          >
            {label}
          </Text>
        ) : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.muted}
          secureTextEntry={secureTextEntry}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize ?? "none"}
          autoCorrect={false}
          keyboardType={keyboardType}
          textContentType={textContentType}
          returnKeyType={last ? "go" : "next"}
          blurOnSubmit={false}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            paddingHorizontal: 14,
            paddingTop: value !== "" ? 10 : 0,
            textAlign: "center",
            ...webType.small,
            fontWeight: "500",
            color: c.text,
            ...({ outlineStyle: "none" } as object),
          }}
        />
      </View>
    </Pressable>
  );
}

/** The main button: the green gradient; it lifts and glows on hover, sinks when pressed. */
export function GreenButton({
  label,
  at,
  disabled,
  onPress,
}: {
  label: string;
  at: number;
  disabled: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const { box, inside } = useGrowFromMiddle(at);
  const press = usePressScale(box);
  useHoverLift(box, (hovered || focused) && !disabled, {
    y: -1,
    shadow: { rest: "0 0 0 rgba(5,208,130,0)", lifted: "0 8px 26px rgba(5,208,130,0.3)" },
  });
  const fill = `auth-go-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Pressable
      ref={box}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        height: FIELD_HEIGHT,
        marginTop: 6,
        borderRadius: RADIUS,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10">
          <Defs>
            <LinearGradient id={fill} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={GREEN_FROM} />
              <Stop offset="1" stopColor={GREEN_TO} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="10" fill={`url(#${fill})`} />
        </Svg>
      </View>
      <View ref={inside}>
        <Text style={{ ...webType.body, fontWeight: "700", color: GREEN_INK }}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** The second button (Welcome's "I have an invite"): the fields' fill, a step up on hover. */
export function PlainButton({
  label,
  at,
  onPress,
}: {
  label: string;
  at: number;
  onPress: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const { box, inside } = useGrowFromMiddle(at);
  const press = usePressScale(box);
  const [restFill] = useState(c.panelRaised);
  useTweenTo(box, { backgroundColor: hovered || focused ? c.panelHigh : c.panelRaised }, 0.2);
  return (
    <Pressable
      ref={box}
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        height: FIELD_HEIGHT,
        borderRadius: RADIUS,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: restFill,
      }}
    >
      <View ref={inside}>
        <Text style={{ ...webType.body, fontWeight: "600", color: c.text }}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** A small link under the form: quiet, its words turning to the text colour and underlined. */
export function SmallLink({ label, onPress }: { label: string; onPress: () => void }) {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={6}
    >
      <Text
        style={{
          ...webType.tiny,
          fontWeight: "500",
          color: active ? c.text : c.muted,
          textDecorationLine: active ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Lets its contents fade in at `at` seconds (the hint under the title, the links at the end). */
export function FadeIn({ at, children }: { at: number; children: React.ReactNode }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(box, { opacity: 0 }, 0.5, at);
  return <View ref={box}>{children}</View>;
}

/** How long each letter of the title takes to type. */
export const LETTER_SECONDS = 0.055;

/**
 * The title, typed out a letter at a time from `at` seconds (the clip's "Welcome to Stated"), a
 * caret at its end while it types. Screen readers get the whole title at once. Reduce Motion: all
 * at once.
 */
export function TypedTitle({ title, at }: { title: string; at: number }): JSX.Element {
  const c = usePageColors();
  const reduceMotion = useWebReducedMotion();
  const [count, setCount] = useState(reduceMotion ? title.length : 0);
  useEffect(() => {
    if (reduceMotion) return;
    let letters = 0;
    let timer = setTimeout(function next() {
      letters += 1;
      setCount(letters);
      if (letters < title.length) timer = setTimeout(next, LETTER_SECONDS * 1000);
    }, at * 1000);
    return () => clearTimeout(timer);
  }, [title, at, reduceMotion]);
  const shown = reduceMotion ? title : title.slice(0, count);
  const typing = shown.length < title.length;

  return (
    <View
      accessibilityRole="header"
      aria-level={1}
      aria-label={title}
      style={{
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        minHeight: 28,
        marginBottom: 12,
      }}
    >
      <Text
        aria-hidden
        style={{
          fontFamily: fonts.bold,
          fontSize: 22,
          lineHeight: 28,
          letterSpacing: -0.3,
          color: c.text,
          textAlign: "center",
        }}
      >
        {shown}
      </Text>
      {typing ? (
        <View
          aria-hidden
          style={{ width: 2, height: 20, marginLeft: 2, backgroundColor: c.text }}
        />
      ) : null}
    </View>
  );
}
