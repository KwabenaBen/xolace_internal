import { Ionicons } from "@expo/vector-icons";
import { useId, useRef, useState, type ComponentProps, type ComponentRef, type JSX } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { openProof, proofParts } from "@/components/task/use-review-decision";
import { colors, fonts, type PageColors } from "@/components/ui/theme";

import { useEnterFrom, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, pressOnSpace, webType } from "../web-theme";

/**
 * The parts the task panel's cards are made of (the review, more time, the history), after the
 * Task Management pin's "Main Task" card and GetDone's form card: a panel card, its head (an icon
 * tile, the title and a stage chip), quotes on an edge, the proof as an attachment, the
 * acceptance criteria as numbered rows that tick, and GetDone's full-width buttons.
 */

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** The criteria's number circles, in turn (the Task Management pin's coloured steps). */
const NUMBER_FILLS = [colors.sky, colors.lavender, colors.pink, colors.yellow, colors.green];

/** A card on the panel: the panel's fill, a hairline, and an optional coloured left edge. */
export function TaskCard({
  c,
  edge,
  label,
  children,
}: {
  c: PageColors;
  /** A coloured left edge (the request for more time's yellow). */
  edge?: string;
  /** Names the card for screen readers (a region). */
  label?: string;
  children: React.ReactNode;
}): JSX.Element {
  const card = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(card, { opacity: 0, y: 10 }, 0.4);
  return (
    <View
      ref={card}
      role={label !== undefined ? "region" : undefined}
      aria-label={label}
      style={{
        borderRadius: 20,
        borderWidth: 1,
        borderColor: c.hairline,
        borderLeftWidth: edge !== undefined ? 4 : 1,
        borderLeftColor: edge ?? c.hairline,
        backgroundColor: c.panel,
        padding: 16,
        gap: 14,
      }}
    >
      {children}
    </View>
  );
}

/** A card's head: an icon tile in a sticker colour, the title and its line, and a stage chip. */
export function CardHead({
  c,
  icon,
  tile,
  title,
  line,
  chip,
  chipFill,
}: {
  c: PageColors;
  icon: IconName;
  tile: string;
  title: string;
  line: string;
  chip: string;
  chipFill: string;
}): JSX.Element {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: tile,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={19} color={colors.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{
            fontFamily: fonts.extraBold,
            fontSize: 18,
            lineHeight: 22,
            letterSpacing: -0.3,
            color: c.text,
          }}
        >
          {title}
        </Text>
        <Text style={{ ...webType.tiny, color: c.muted }}>{line}</Text>
      </View>
      <View
        style={{
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 4,
          backgroundColor: chipFill,
        }}
      >
        <Text
          numberOfLines={1}
          style={{ ...webType.tiny, fontSize: 11, fontWeight: "700", color: colors.ink }}
        >
          {chip}
        </Text>
      </View>
    </View>
  );
}

/**
 * Words someone wrote, on the page's fill with a coloured left edge: orange for changes asked
 * for, green for an approval, a hairline otherwise. `caption` says whose words they are.
 */
export function QuoteBox({
  c,
  text,
  edge,
  caption,
}: {
  c: PageColors;
  text: string;
  edge?: string;
  caption?: string;
}): JSX.Element {
  return (
    <View style={{ gap: 4 }}>
      {caption !== undefined ? (
        <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>{caption}</Text>
      ) : null}
      <View
        style={{
          borderLeftWidth: 3,
          borderLeftColor: edge ?? c.hairline,
          backgroundColor: c.page,
          borderTopLeftRadius: 6,
          borderBottomLeftRadius: 6,
          borderTopRightRadius: 12,
          borderBottomRightRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 9,
        }}
      >
        <Text selectable style={{ ...webType.small, color: c.text }}>
          {text}
        </Text>
      </View>
    </View>
  );
}

/**
 * The proof as an attachment (a paperclip, its label, the site in bold then the rest, an open
 * mark); it lifts and its edge darkens on hover, and opens the link in a new tab.
 */
export function ProofChip({
  c,
  url,
  label = "Proof",
}: {
  c: PageColors;
  url: string;
  label?: string;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const chip = useRef<ComponentRef<typeof Pressable>>(null);
  const ring = useRef<ComponentRef<typeof View>>(null);
  const active = hovered || focused;
  useTweenTo(chip, { y: active ? -2 : 0 }, 0.2);
  useTweenTo(ring, { opacity: active ? 1 : 0 }, 0.2);
  const { host, rest } = proofParts(url);
  return (
    <Pressable
      ref={chip}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${url}. Opens in a new tab`}
      onPress={() => openProof(url)}
      {...pressOnEnter(() => openProof(url))}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        alignSelf: "flex-start",
        maxWidth: "100%",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.page,
        paddingHorizontal: 10,
        paddingVertical: 7,
      }}
    >
      <View
        ref={ring}
        style={[
          StyleSheet.absoluteFill,
          { opacity: 0, margin: -1, borderRadius: 12, borderWidth: 1, borderColor: c.text },
        ]}
      />
      <Ionicons name="attach-outline" size={16} color={c.text} />
      <Text numberOfLines={1} style={{ ...webType.small, flexShrink: 1, color: c.muted }}>
        <Text style={{ fontWeight: "700", color: c.text }}>{label} </Text>
        <Text style={{ fontWeight: "700", color: c.text }}>{host}</Text>
        {rest}
      </Text>
      <Ionicons name="open-outline" size={14} color={c.muted} />
    </Pressable>
  );
}

/**
 * The acceptance criteria as numbered rows (the Task Management pin's steps), each in its own
 * colour. With `ticks`, each row has a tick circle that fills green (and a green edge shows on
 * the right) once it's ticked; with `onToggle` too, a row is a checkbox the verifier ticks.
 */
export function CriteriaRows({
  c,
  criteria,
  ticks,
  onToggle,
}: {
  c: PageColors;
  criteria: string[];
  ticks?: boolean[];
  onToggle?: (index: number) => void;
}): JSX.Element {
  // Ticking: a group of checkboxes; otherwise a list of the criteria.
  const tickable = onToggle !== undefined;
  return (
    <View
      role={tickable ? "group" : "list"}
      aria-label={tickable ? "Acceptance criteria to tick" : undefined}
      style={{ gap: 6 }}
    >
      {criteria.map((criterion, i) => (
        <CriterionRow
          key={`${i}-${criterion}`}
          c={c}
          index={i}
          text={criterion}
          on={ticks?.[i]}
          onToggle={onToggle !== undefined ? () => onToggle(i) : undefined}
        />
      ))}
    </View>
  );
}

function CriterionRow({
  c,
  index,
  text,
  on,
  onToggle,
}: {
  c: PageColors;
  index: number;
  text: string;
  /** Ticked (a tick circle shows); undefined: no tick circle. */
  on: boolean | undefined;
  onToggle?: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const wash = useRef<ComponentRef<typeof View>>(null);
  const edge = useRef<ComponentRef<typeof View>>(null);
  const tick = useRef<ComponentRef<typeof View>>(null);
  const mark = useRef<ComponentRef<typeof View>>(null);
  const ticked = on === true;
  useTweenTo(wash, { opacity: onToggle !== undefined && (hovered || focused) ? 1 : 0 }, 0.2);
  useTweenTo(edge, { opacity: ticked ? 1 : 0 }, 0.25);
  useTweenTo(tick, { scale: ticked ? 1.08 : 1 }, 0.3);
  useTweenTo(mark, { opacity: ticked ? 1 : 0 }, 0.2);
  const spoken = `${index + 1}. ${text}`;
  const rowStyle = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    borderRadius: 12,
    backgroundColor: c.page,
    paddingHorizontal: 10,
    paddingVertical: 9,
    overflow: "hidden" as const,
  };
  const inside = (
    <>
      <View
        ref={wash}
        style={[StyleSheet.absoluteFill, { opacity: 0, backgroundColor: c.panelRaised }]}
      />
      <View
        ref={edge}
        style={{
          position: "absolute",
          right: 0,
          top: 8,
          bottom: 8,
          width: 4,
          borderTopLeftRadius: 4,
          borderBottomLeftRadius: 4,
          backgroundColor: colors.green,
          opacity: 0,
        }}
      />
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 999,
          backgroundColor: NUMBER_FILLS[index % NUMBER_FILLS.length],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{ fontFamily: fonts.extraBold, fontSize: 11, lineHeight: 14, color: colors.ink }}
        >
          {index + 1}
        </Text>
      </View>
      <Text style={{ ...webType.body, flex: 1, minWidth: 0, color: c.text }}>{text}</Text>
      {on !== undefined ? (
        <View
          ref={tick}
          style={{
            width: 22,
            height: 22,
            marginRight: 6,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: ticked ? colors.green : c.hairline,
            backgroundColor: ticked ? colors.green : "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View ref={mark} style={{ opacity: 0 }}>
            <Ionicons name="checkmark" size={13} color={colors.ink} />
          </View>
        </View>
      ) : null}
    </>
  );
  if (onToggle === undefined) {
    // Read only: a plain list item (a disabled button would be read out as dimmed).
    return (
      <View
        role="listitem"
        accessible
        accessibilityLabel={`${spoken}${on === undefined ? "" : ticked ? ", met" : ", not met"}`}
        style={rowStyle}
      >
        {inside}
      </View>
    );
  }
  return (
    <Pressable
      role="checkbox"
      aria-checked={ticked}
      accessibilityLabel={spoken}
      onPress={onToggle}
      // React Native Web only lets Space press a "button"; a checkbox ticks on Space too.
      {...pressOnSpace(onToggle)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{ ...rowStyle, cursor: "pointer" }}
    >
      {inside}
    </Pressable>
  );
}

/** "Criteria ticked 3/5" over a lavender-to-violet bar that eases to the new length. */
export function CriteriaProgress({
  c,
  label,
  done,
  total,
}: {
  c: PageColors;
  label: string;
  done: number;
  total: number;
}): JSX.Element {
  const fill = useRef<ComponentRef<typeof View>>(null);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  useTweenTo(fill, { width: `${percent}%` }, 0.4);
  // GSAP eases the width from here on; React only gives the first one.
  const [startWidth] = useState(percent);
  const id = `crit-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <View accessible accessibilityLabel={`${label}: ${done} of ${total}`} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ ...webType.tiny, color: c.muted }}>{label}</Text>
        <Text style={{ ...webType.tiny, fontWeight: "700", color: c.text }}>
          {done}/{total}
        </Text>
      </View>
      <View
        style={{ height: 7, borderRadius: 6, backgroundColor: c.panelRaised, overflow: "hidden" }}
      >
        <View ref={fill} style={{ width: `${startWidth}%`, height: "100%" }}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.lavender} />
                <Stop offset="1" stopColor={colors.violet} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={3.5} fill={`url(#${id})`} />
          </Svg>
        </View>
      </View>
    </View>
  );
}

/** Who's on the request: "Verifier", their avatar and name (or an admin's people mark). */
export function PersonTag({
  c,
  role,
  person,
  name,
}: {
  c: PageColors;
  role: string;
  /** Their avatar; null shows the team's people mark (an admin, whoever decides). */
  person: { _id: string; name: string } | null;
  name: string;
}): JSX.Element {
  return (
    <View
      accessible
      accessibilityLabel={`${role}: ${name}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}
    >
      <Text style={{ ...webType.tiny, color: c.muted }}>{role}</Text>
      {person !== null ? (
        <Avatar size={26} fill={pastelFor(person._id)} name={person.name} />
      ) : (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 999,
            backgroundColor: c.panelRaised,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="people-outline" size={14} color={c.text} />
        </View>
      )}
      <Text numberOfLines={1} style={{ ...webType.tiny, flexShrink: 1, color: c.text }}>
        {name}
      </Text>
    </View>
  );
}

/** A thin line across the card, then a row (who's on the request). */
export function Divided({ c, children }: { c: PageColors; children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        borderTopWidth: 1,
        borderTopColor: c.hairline,
        paddingTop: 12,
      }}
    >
      {children}
    </View>
  );
}

/**
 * GetDone's full-width button: `primary` (the accent), `ghost` (outlined; `danger` turns its edge
 * and words red on hover) or a sticker `fill` (sending back, in orange). Lifts on hover.
 */
export function WideButton({
  c,
  label,
  onPress,
  variant = "primary",
  fill,
  disabled = false,
  busy = false,
}: {
  c: PageColors;
  label: string;
  onPress: () => void;
  variant?: "primary" | "ghost" | "danger";
  /** A sticker colour instead of the accent, with ink words. */
  fill?: string;
  disabled?: boolean;
  busy?: boolean;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const ring = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(button);
  const live = !disabled && !busy;
  useTweenTo(button, { y: live && hovered ? -1 : 0 }, 0.2);
  useTweenTo(ring, { opacity: live && hovered ? 1 : 0 }, 0.2);
  const ghost = variant !== "primary";
  const ink = ghost
    ? variant === "danger" && hovered && live
      ? c.danger
      : c.text
    : fill !== undefined
      ? colors.ink
      : c.accentText;
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !live, busy }}
      aria-busy={busy}
      disabled={!live}
      onPress={onPress}
      {...(live ? press : {})}
      {...hover}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: ghost ? c.hairline : (fill ?? c.accent),
        backgroundColor: ghost ? c.page : (fill ?? c.accent),
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
        paddingVertical: 11,
        opacity: disabled ? 0.4 : 1,
        cursor: live ? "pointer" : "not-allowed",
      }}
    >
      {ghost ? (
        <View
          ref={ring}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: 0,
              margin: -1,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: variant === "danger" ? c.danger : c.text,
            },
          ]}
        />
      ) : null}
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={{ ...webType.body, fontWeight: "700", color: ink }}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Two wide buttons side by side. */
export function ButtonPair({ children }: { children: React.ReactNode }): JSX.Element {
  return <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>;
}

/** A small muted line under the buttons (why one is off, who's next). */
export function Hint({
  c,
  text,
  center = true,
}: {
  c: PageColors;
  text: string;
  center?: boolean;
}): JSX.Element {
  return (
    <Text style={{ ...webType.tiny, color: c.muted, textAlign: center ? "center" : "left" }}>
      {text}
    </Text>
  );
}

/** A refusal or a missing reason, in the danger red, read out as it appears. */
export function ErrorLine({ c, error }: { c: PageColors; error: string | null }) {
  if (error === null) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ ...webType.small, fontWeight: "600", color: c.danger }}
    >
      {error}
    </Text>
  );
}

/** A note to write (why it's sent back, a reason, a comment): an icon and a growing text box. */
export function NoteField({
  c,
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  autoFocus = false,
  icon = "chatbox-ellipses-outline",
}: {
  c: PageColors;
  /** What it's for, for screen readers. */
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  maxLength: number;
  autoFocus?: boolean;
  icon?: IconName;
}): JSX.Element {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: focused ? c.text : c.hairline,
        backgroundColor: c.page,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <View style={{ paddingTop: 2 }}>
        <Ionicons name={icon} size={16} color={c.muted} />
      </View>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.placeholder}
        selectionColor={c.text}
        multiline
        maxLength={maxLength}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          ...webType.body,
          flex: 1,
          minHeight: 44,
          maxHeight: 160,
          color: c.fieldText,
          textAlignVertical: "top",
          // The field's own edge shows focus, so no browser ring inside it, and no drag corner
          // (React Native's types don't list these; the web passes them through).
          ...({ outlineStyle: "none", resize: "none" } as object),
        }}
      />
    </View>
  );
}
