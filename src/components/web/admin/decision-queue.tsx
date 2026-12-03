import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { timeAgo } from "@/components/activity/describe";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { LiquidButton } from "../liquid-button";
import { useEnterFrom, useHoverLift } from "../motion";
import { SlidingTabs } from "../page";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { QUEUE_KINDS, type QueueItem, type QueueKind } from "./admin-data";

export type QueueFilter = "all" | QueueKind;

const SHADOW = {
  rest: "0px 0px 0px rgba(0,0,0,0)",
  lifted: "0px 16px 30px rgba(0,0,0,0.16)",
};
const GAP = 16;
/** Quieter ink on the lime card, still 4.5:1 or better. */
const LIME_MUTED = "rgba(17,17,17,0.72)";

/** How each kind says who asked: "submitted 2 h ago", "asked yesterday", "proposed Tue 11 Nov". */
const ASKED: Record<QueueKind, string> = {
  verification: "submitted",
  extension: "asked",
  proposal: "proposed",
};

/**
 * "Waiting for you" on the website's Admin page, after the PulseTrack pin's activity cards: chips
 * to filter by kind (the highlight slides between them), then a card per decision, longest waiting
 * first and in lime: who asked and when, the task, the dates or feature, a status and a liquid
 * Verify / Decide / Review button. Each opens the task's side panel, where it's decided. Every
 * card stays on the page and the chips only hide them, so switching chips builds nothing anew.
 */
export function DecisionQueue({
  items,
  counts,
  filter,
  onFilter,
  columns,
  now,
  onOpenTask,
}: {
  items: QueueItem[];
  counts: Record<QueueKind, number>;
  filter: QueueFilter;
  onFilter: (filter: QueueFilter) => void;
  columns: 2 | 3;
  now: number;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const kinds = (Object.keys(QUEUE_KINDS) as QueueKind[]).filter((kind) => counts[kind] > 0);
  const shown = items.filter((item) => filter === "all" || item.kind === filter);

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 20, letterSpacing: -0.4, color: c.text }}
        >
          Waiting for you
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>{items.length}</Text>
      </View>

      {items.length === 0 ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            borderRadius: 22,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: c.hairline,
            paddingVertical: 30,
            paddingHorizontal: 24,
          }}
        >
          <Ionicons name="checkmark-done-outline" size={24} color={c.muted} />
          <Text style={{ ...webType.body, color: c.muted }}>
            Nothing waiting for you. Tasks to verify, requests for more time and the team&apos;s
            proposals show up here.
          </Text>
        </View>
      ) : (
        <>
          {kinds.length > 1 ? (
            <SlidingTabs<QueueFilter>
              variant="pills"
              label="Show decisions by kind"
              value={filter}
              onChange={onFilter}
              tabs={[
                { value: "all", label: "All", count: items.length },
                ...kinds.map((kind) => ({
                  value: kind,
                  label: QUEUE_KINDS[kind].label,
                  count: counts[kind],
                  dot: QUEUE_KINDS[kind].dot,
                })),
              ]}
            />
          ) : null}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              rowGap: GAP,
              marginHorizontal: -GAP / 2,
            }}
          >
            {items.map((item, i) => (
              <View
                key={item.key}
                style={{
                  display: shown.includes(item) ? "flex" : "none",
                  width: columns === 3 ? "33.333%" : "50%",
                  paddingHorizontal: GAP / 2,
                }}
              >
                <QueueCard
                  c={c}
                  item={item}
                  index={i}
                  lime={item === shown[0]}
                  now={now}
                  onOpen={() => onOpenTask(item.taskId)}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function QueueCard({
  c,
  item,
  index,
  lime,
  now,
  onOpen,
}: {
  c: PageColors;
  item: QueueItem;
  index: number;
  /** The longest waiting of those shown: in lime, like the reference's highlighted card. */
  lime: boolean;
  now: number;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, active, { y: -5, shadow: SHADOW });
  // The stagger is fixed when the card first appears: a card moving up a place mustn't replay it.
  const [delay] = useState(Math.min(index, 6) * 0.05);
  useEnterFrom(card, { y: 22, opacity: 0 }, 0.5, delay);

  const kind = QUEUE_KINDS[item.kind];
  const ink = lime ? colors.ink : c.text;
  const muted = lime ? LIME_MUTED : c.muted;
  const name = item.person?.name ?? "Someone";
  const asked = `${ASKED[item.kind]} ${timeAgo(item.since, now)}`;

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${kind.label}: ${item.title}. ${name}${item.person?.title ? `, ${item.person.title}` : ""}, ${asked}.${item.detail !== "" ? ` ${item.detail}.` : ""} ${item.status.label}.${lime ? " Waiting longest." : ""} Opens the task to ${kind.verb.toLowerCase()}.`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        minHeight: 228,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: lime ? colors.lime : c.hairline,
        backgroundColor: lime ? colors.lime : c.panel,
        padding: 16,
        gap: 14,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {item.person !== null ? (
          <Avatar size={36} fill={pastelFor(item.person._id)} name={item.person.name} />
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: ink }}>
            {name}
          </Text>
          <Text numberOfLines={1} style={{ ...webType.tiny, color: muted }}>
            {item.person?.title ? `${item.person.title} · ` : ""}
            {asked}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            borderWidth: 1.5,
            borderColor: ink,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={kind.icon} size={21} color={ink} />
        </View>
        <Text
          numberOfLines={3}
          style={{
            flex: 1,
            fontFamily: fonts.extraBold,
            fontSize: 19,
            lineHeight: 23,
            letterSpacing: -0.3,
            color: ink,
          }}
        >
          {item.title}
        </Text>
      </View>
      {item.detail !== "" ? (
        <Text numberOfLines={1} style={{ ...webType.tiny, color: muted, marginTop: -6 }}>
          {item.detail}
        </Text>
      ) : null}

      <View
        style={{
          marginTop: "auto",
          flexDirection: "row",
          // A narrow card puts the button under the status rather than cutting the words off.
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: lime ? "rgba(17,17,17,0.15)" : c.hairline,
            backgroundColor: lime ? "rgba(255,255,255,0.55)" : c.page,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <View
            style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.status.dot }}
          />
          <Text style={{ ...webType.tiny, fontWeight: "600", color: ink }}>
            {item.status.label}
          </Text>
        </View>
        <LiquidButton
          label={kind.verb}
          fill={lime ? colors.ink : c.accent}
          ink={lime ? colors.white : c.accentText}
          active={active}
          size={36}
        />
      </View>
    </Pressable>
  );
}
