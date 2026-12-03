import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors } from "@/components/ui/theme";

import { LiquidButton } from "../liquid-button";
import { useEnterFrom, useHoverLift } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { firstName, WAITING_WORDS, type WaitingItem } from "./my-tasks-data";

/** The two big cards' colours, after the reference's pair: yellow, then orange. */
const BIG_FILLS = [colors.yellow, colors.orange] as const;
/** The smaller cards', after the reference's row of four. */
const SMALL_FILLS = [colors.pink, colors.green, colors.peach, colors.sky] as const;
const SHADOW = {
  rest: "0px 0px 0px rgba(0,0,0,0)",
  lifted: "0px 18px 32px rgba(0,0,0,0.22)",
};

/**
 * "Waiting on you" on the website's My Tasks, after the VOXIE dashboard the team picked: the first
 * two things as big bold cards (who asked, what, and a liquid button: Review, Verify or Decide),
 * the rest as a row of smaller cards. Each opens its task, where the decision is made. Stickers
 * keep their colours in both themes, with ink text.
 */
export function WaitingCards({
  items,
  compact,
  onOpenTask,
}: {
  items: WaitingItem[];
  /** A narrower main column: the big cards' drawings shrink so they stay clear of the words. */
  compact: boolean;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const big = items.slice(0, 2);
  const small = items.slice(2);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 20, letterSpacing: -0.4, color: c.text }}
        >
          Waiting on you
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>{items.length}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 18 }}>
        {big.map((item, i) => (
          <View key={item.key} style={{ flex: 1, minWidth: 0 }}>
            <BigCard
              item={item}
              fill={BIG_FILLS[i % BIG_FILLS.length]}
              index={i}
              compact={compact}
              onOpen={() => onOpenTask(item.taskId)}
            />
          </View>
        ))}
        {/* One card alone keeps half the row, like the reference's pair. */}
        {big.length === 1 ? <View style={{ flex: 1 }} /> : null}
      </View>
      {small.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14, marginHorizontal: -7 }}>
          {small.map((item, i) => (
            <View key={item.key} style={{ width: "25%", paddingHorizontal: 7 }}>
              <SmallCard
                item={item}
                fill={SMALL_FILLS[i % SMALL_FILLS.length]}
                onOpen={() => onOpenTask(item.taskId)}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** What screen readers hear for a card: what it is, who asked, the task and its feature. */
function spoken(item: WaitingItem): string {
  const words = WAITING_WORDS[item.kind];
  const who = item.person?.name ?? "Someone";
  const feature = item.featureTitle !== undefined ? `, ${item.featureTitle}` : "";
  return `${words.label}: ${item.title}${feature}. ${who}, ${item.when}. Opens the task to ${words.verb.toLowerCase()}.`;
}

/** "Kofi · Peer review · 2 days ago", with their avatar. */
function AskedBy({ item, size }: { item: WaitingItem; size: number }): JSX.Element {
  const words = WAITING_WORDS[item.kind];
  const who = item.person !== null ? firstName(item.person.name) : "Someone";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
      {item.person !== null ? (
        <Avatar size={size} fill={pastelFor(item.person._id)} name={item.person.name} />
      ) : null}
      <Text numberOfLines={1} style={{ ...webType.tiny, fontWeight: "600", color: colors.ink }}>
        {who} · {words.label} · {item.when}
      </Text>
    </View>
  );
}

function BigCard({
  item,
  fill,
  index,
  compact,
  onOpen,
}: {
  item: WaitingItem;
  fill: string;
  index: number;
  compact: boolean;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, active, { y: -5, shadow: SHADOW });
  // The stagger is fixed when the card first appears: a card moving up a place mustn't replay it.
  const [delay] = useState(0.06 * index);
  useEnterFrom(card, { y: 24, opacity: 0 }, 0.55, delay);

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={spoken(item)}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        minHeight: 196,
        borderRadius: 22,
        paddingHorizontal: 22,
        paddingVertical: 20,
        justifyContent: "space-between",
        gap: 14,
        backgroundColor: fill,
        overflow: "hidden",
      }}
    >
      <WaitingArt kind={item.kind} scale={compact ? 0.75 : 1} />
      <View
        style={{
          alignSelf: "flex-start",
          maxWidth: "100%",
          borderRadius: 999,
          borderWidth: 1,
          borderColor: colors.ink,
          paddingLeft: item.person !== null ? 3 : 10,
          paddingRight: 10,
          paddingVertical: 3,
        }}
      >
        <AskedBy item={item} size={22} />
      </View>
      <Text
        numberOfLines={2}
        style={{
          maxWidth: "62%",
          fontFamily: fonts.extraBold,
          fontSize: 28,
          lineHeight: 32,
          letterSpacing: -0.6,
          color: colors.ink,
        }}
      >
        {item.title}
      </Text>
      <View style={{ alignSelf: "flex-start" }}>
        <LiquidButton
          label={WAITING_WORDS[item.kind].verb}
          fill={colors.ink}
          ink={colors.white}
          active={active}
          size={38}
        />
      </View>
    </Pressable>
  );
}

function SmallCard({
  item,
  fill,
  onOpen,
}: {
  item: WaitingItem;
  fill: string;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, hovered || focused, { y: -4, shadow: SHADOW });

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={spoken(item)}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        minHeight: 116,
        borderRadius: 16,
        padding: 14,
        justifyContent: "space-between",
        gap: 12,
        backgroundColor: fill,
      }}
    >
      <AskedBy item={item} size={20} />
      <Text
        numberOfLines={2}
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 16,
          lineHeight: 19,
          color: colors.ink,
        }}
      >
        {item.title}
      </Text>
    </Pressable>
  );
}

/**
 * The big card's line drawing, in place of the reference's illustrations: a code squiggle for a
 * peer review, a tick in a ring to verify, a clock for more time. Decoration only.
 */
function WaitingArt({ kind, scale }: { kind: WaitingItem["kind"]; scale: number }): JSX.Element {
  const stroke = {
    stroke: colors.ink,
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <View aria-hidden style={styles.art}>
      <Svg width={200 * scale} height={170 * scale} viewBox="0 0 200 170">
        {kind === "peer_review" ? (
          <>
            <Path d="M20 120 L50 70 L80 120 L110 70 L140 120 L170 70" strokeWidth={9} {...stroke} />
            <Circle cx={150} cy={40} r={16} strokeWidth={6} {...stroke} />
          </>
        ) : kind === "verification" ? (
          <>
            <Circle cx={120} cy={92} r={58} strokeWidth={7} {...stroke} />
            <Path d="M92 94 L114 116 L152 72" strokeWidth={10} {...stroke} />
          </>
        ) : (
          <>
            <Circle cx={120} cy={92} r={58} strokeWidth={7} {...stroke} />
            <Path d="M120 58 L120 94 L146 108" strokeWidth={9} {...stroke} />
            <Rect x={112} y={20} width={16} height={10} rx={3} strokeWidth={6} {...stroke} />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  // Behind the words and the button, and never in the way of a click.
  art: { position: "absolute", right: -6, bottom: -10, pointerEvents: "none" },
});
