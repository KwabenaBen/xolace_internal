import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ComponentRef,
  type JSX,
} from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { colors, PAPER, usePageColors } from "@/components/ui/theme";
import { useAnnounce } from "@/lib/use-announce";

import { useInert, useShake, useTweenTo, useWebReducedMotion } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { AuthMark, markWillFly } from "./auth-mark";
import { MARK_HEIGHT, MARK_WIDTH } from "./auth-mark-shape";
import {
  AuthField,
  FadeIn,
  GreenButton,
  LETTER_SECONDS,
  PlainButton,
  SmallLink,
  TypedTitle,
  type FieldSpec,
} from "./auth-parts";

const FORM_WIDTH = 300;
/** When the dots fly in (the first page this tab opens), the title waits for them to land. */
const AFTER_FLIGHT = 1.55;
const AFTER_NOTHING = 0.15;
/** Each field, then the buttons, grows in this long after the one before. */
const STAGGER = 0.16;
/**
 * After a sign-in goes through, the app takes a moment to take over (the server confirms the
 * session first): the loader keeps going meanwhile, at most this long.
 */
const HOLD_MS = 6000;

type Action = { label: string; onPress: () => void };

/**
 * A signed-out page on a computer (Welcome, Sign in, Sign up, Reset password), after the user's
 * "Stated" login clip: the theme's plain page with a faint light from above, Cadence's dot "c"
 * on the left and a small form on the right. The first time, the dots fly in and settle; then
 * the title types out, the line under it fades in, the fields and buttons grow in one by one and
 * the links fade in. While signing in (`busy`, and on until the app takes over) the form fades
 * away and can't be reached, and the mark slides to the middle and becomes the loader. An error
 * is one red line over the button, and the form shakes; a `notice` is a quiet line instead. The
 * phone keeps its own pages (AuthFormScreen).
 */
export function WebAuthScreen({
  title,
  hint,
  fields = [],
  error,
  notice,
  busy = false,
  primary,
  secondary,
  links = [],
  note,
  back = true,
}: {
  title: string;
  hint?: string;
  fields?: FieldSpec[];
  error: string | null;
  /** Good news in the error's place (Reset's "Your password is changed"): no red, no shake. */
  notice?: string | null;
  busy?: boolean;
  primary: Action;
  secondary?: Action;
  links?: Action[];
  /** Quiet words under the buttons (Welcome's "Invite-only"). */
  note?: string;
  /** The back arrow in the corner (not on Welcome). */
  back?: boolean;
}): JSX.Element {
  const c = usePageColors();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const reduceMotion = useWebReducedMotion();
  // Settled as the page opens, so the timings don't move once the dots have landed.
  const [intro] = useState(() => markWillFly());
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const markBox = useRef<ComponentRef<typeof View>>(null);
  const form = useRef<ComponentRef<typeof View>>(null);
  const shaker = useRef<ComponentRef<typeof View>>(null);
  const gap = width >= 1400 ? 140 : width >= 1200 ? 110 : 80;

  // A sign-in that went through (busy ended with no error) keeps the loader on until the app
  // takes over, or HOLD_MS passes (signIn can also end quietly without signing in).
  const [wasBusy, setWasBusy] = useState(busy);
  const [holding, setHolding] = useState(false);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    setHolding(!busy && error === null);
  }
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => setHolding(false), HOLD_MS);
    return () => clearTimeout(timer);
  }, [holding]);
  const sending = busy || (holding && error === null);

  // Each press of the main button is a new attempt: the same error again still shakes the form
  // and is read out again.
  const [attempt, setAttempt] = useState(0);
  const send = () => {
    if (sending) return;
    setAttempt((n) => n + 1);
    primary.onPress();
  };
  useAnnounce(error);
  useShake(shaker, error === null ? null : `${attempt}:${error}`);

  // The order things arrive in (seconds from opening).
  const typeAt = intro ? AFTER_FLIGHT : AFTER_NOTHING;
  const typed = typeAt + title.length * LETTER_SECONDS;
  const growAt = typed + 0.25;
  const firstButton = growAt + fields.length * STAGGER;
  const linksAt = firstButton + (secondary !== undefined ? 2 : 1) * STAGGER + 0.2;

  // The first field takes the focus once it has grown in (typing into an empty space would be
  // lost on the eye).
  useEffect(() => {
    const timer = setTimeout(
      () => inputs.current[0]?.focus(),
      reduceMotion ? 0 : (growAt + 0.5) * 1000
    );
    return () => clearTimeout(timer);
  }, [growAt, reduceMotion]);
  // After an error: the first empty field, else the last one (where the fix usually is).
  const emptyAt = fields.findIndex((field) => field.value === "");
  const fixAt = emptyAt === -1 ? fields.length - 1 : emptyAt;
  const errorKey = error === null || busy ? null : `${attempt}:${error}`;
  const [focusedFor, setFocusedFor] = useState<string | null>(null);
  if (errorKey !== focusedFor) setFocusedFor(errorKey);
  // Reads the fields as they are then, but runs only when a new error arrives.
  const focusFix = useEffectEvent(() => inputs.current[fixAt]?.focus());
  useEffect(() => {
    if (focusedFor !== null) focusFix();
  }, [focusedFor]);

  // Sending: the form fades and can't be reached; the mark moves to the middle, small, and spins.
  useTweenTo(form, { opacity: sending ? 0 : 1, x: sending ? 20 : 0 }, 0.4);
  useTweenTo(markBox, { x: sending ? (FORM_WIDTH + gap) / 2 : 0, scale: sending ? 0.28 : 1 }, 0.8);
  useInert(form, sending);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  };
  const submitFrom = (index: number) => {
    if (sending) return;
    if (index < fields.length - 1) inputs.current[index + 1]?.focus();
    else send();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <TopLight dark={c.scheme === "dark"} />
      {/* First in the Tab order, and drawn over the page (a z-index of its own). */}
      {back ? <BackButton onPress={goBack} /> : null}
      {/* Screen readers hear when it's sending (the loader is a picture). */}
      <Text role="status" aria-live="polite" style={styles.unseen}>
        {sending ? "Signing in…" : ""}
      </Text>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap,
          paddingHorizontal: 32,
          paddingVertical: 72,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View ref={markBox} style={{ width: MARK_WIDTH, height: MARK_HEIGHT }}>
          <AuthMark
            color={c.scheme === "dark" ? PAPER : colors.ink}
            fly={intro}
            spinning={sending}
          />
        </View>
        <View ref={form} style={[{ width: FORM_WIDTH }, sending ? styles.noTouch : null]}>
          <View ref={shaker} style={{ gap: 10 }}>
            <TypedTitle title={title} at={typeAt} />
            {hint !== undefined ? (
              <FadeIn at={typed + 0.05}>
                <Text
                  style={{
                    ...webType.tiny,
                    fontWeight: "500",
                    lineHeight: 17,
                    color: c.muted,
                    textAlign: "center",
                    marginTop: -8,
                    marginBottom: 8,
                  }}
                >
                  {hint}
                </Text>
              </FadeIn>
            ) : null}
            {fields.map((field, index) => (
              <AuthField
                key={field.label}
                spec={field}
                at={growAt + index * STAGGER}
                inputRef={(input) => {
                  inputs.current[index] = input;
                }}
                last={index === fields.length - 1}
                onSubmit={() => submitFrom(index)}
              />
            ))}
            {error !== null ? (
              <Text
                // A new attempt mounts it afresh, so the same words are read out again.
                key={attempt}
                accessibilityRole="alert"
                style={{
                  ...webType.tiny,
                  fontWeight: "500",
                  lineHeight: 17,
                  color: c.danger,
                  textAlign: "center",
                }}
              >
                {error}
              </Text>
            ) : notice !== undefined && notice !== null ? (
              <Text
                role="status"
                style={{
                  ...webType.tiny,
                  fontWeight: "600",
                  lineHeight: 17,
                  color: c.text,
                  textAlign: "center",
                }}
              >
                {notice}
              </Text>
            ) : null}
            <GreenButton label={primary.label} at={firstButton} disabled={sending} onPress={send} />
            {secondary !== undefined ? (
              <PlainButton
                label={secondary.label}
                at={firstButton + STAGGER}
                onPress={secondary.onPress}
              />
            ) : null}
            {links.length > 0 || note !== undefined ? (
              <FadeIn at={linksAt}>
                <View style={{ alignItems: "center", gap: 8, marginTop: 10 }}>
                  {links.map((link) => (
                    <SmallLink key={link.label} label={link.label} onPress={link.onPress} />
                  ))}
                  {note !== undefined ? (
                    <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>
                      {note}
                    </Text>
                  ) : null}
                </View>
              </FadeIn>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** The faint light from above the page (the clip's soft top glow). Decoration only. */
function TopLight({ dark }: { dark: boolean }): JSX.Element {
  const id = `auth-light-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const tone = dark ? PAPER : colors.ink;
  return (
    <View aria-hidden style={styles.light}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50" cy="0" r="62" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={tone} stopOpacity={dark ? 0.06 : 0.04} />
            <Stop offset="1" stopColor={tone} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const CLEAR = "rgba(127,127,127,0)";

/** The quiet back arrow in the top left corner: a soft circle behind it on hover or focus. */
function BackButton({ onPress }: { onPress: () => void }): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(button, { backgroundColor: active ? c.panelRaised : CLEAR }, 0.2);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        position: "absolute",
        left: 28,
        top: 26,
        zIndex: 1,
        width: 36,
        height: 36,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: CLEAR,
      }}
    >
      <Ionicons name="arrow-back" size={18} color={active ? c.text : c.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  light: { position: "absolute", top: 0, left: 0, right: 0, height: "60%", pointerEvents: "none" },
  noTouch: { pointerEvents: "none" },
  // Read by screen readers, not shown.
  unseen: { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 },
});
