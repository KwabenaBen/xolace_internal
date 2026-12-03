import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { formatDeadline } from "@convex/lib/dates";

import { timeAgo } from "@/components/activity/describe";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts } from "@/components/ui/theme";
import { EXTENSION_TYPE_LABELS } from "@/constants/labels";

import { LiquidButton } from "../liquid-button";
import { useEnterFrom, useHoverLift } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import type { Request } from "./lists-data";

const INK_MUTED = "rgba(17,17,17,0.78)";
const SHADOW = { rest: "0px 0px 0px rgba(0,0,0,0)", lifted: "0px 16px 30px rgba(0,0,0,0.18)" };

/**
 * A request for more time on the Waiting page: a yellow sticker card (the Board's pastels) with
 * who asked and when, the task, the date asked for and why, whether approving it would count as
 * late, and Decide when it's yours (a look: the whole card opens the task, where it's decided).
 */
export function RequestCard({
  item,
  now,
  late,
  yours,
  index,
  onOpen,
}: {
  item: Request;
  now: number;
  late: boolean;
  yours: boolean;
  index: number;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const [delay] = useState(Math.min(index, 5) * 0.06);
  useHoverLift(card, active, { y: -5, rotate: -0.6, shadow: SHADOW });
  useEnterFrom(card, { y: 16, opacity: 0 }, 0.5, delay);
  const { request, task, feature } = item;
  const who = request.requester?.name ?? "Someone";
  const type = EXTENSION_TYPE_LABELS[request.type].toLowerCase();
  const until = formatDeadline(request.requestedDeadline, now);
  const status = late ? "Would count as late" : "Would be on time";

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${who} asked for more time on ${task.title}, ${timeAgo(request.requestedAt, now)}: until ${until} (${type}). “${request.reason}” ${status}.${yours ? " Yours to decide." : ""} Opens the task.`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flex: 1,
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: colors.ink,
        backgroundColor: colors.yellow,
        padding: 18,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {request.requester !== null ? (
          <Avatar size={34} fill={pastelFor(request.requester._id)} name={request.requester.name} />
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: colors.ink }}>
            {who}
          </Text>
          <Text numberOfLines={1} style={{ ...webType.tiny, color: INK_MUTED }}>
            {request.requester?.title ? `${request.requester.title} · ` : ""}asked{" "}
            {timeAgo(request.requestedAt, now)}
          </Text>
        </View>
      </View>
      <Text
        numberOfLines={2}
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 20,
          lineHeight: 24,
          letterSpacing: -0.3,
          color: colors.ink,
        }}
      >
        {task.title}
      </Text>
      <Text style={{ ...webType.small, color: colors.ink }}>
        Until <Text style={{ fontWeight: "700" }}>{until}</Text> ({type}) · {feature.title}
      </Text>
      <View
        style={{
          borderRadius: 12,
          backgroundColor: colors.tagFill,
          paddingHorizontal: 12,
          paddingVertical: 9,
        }}
      >
        <Text style={{ ...webType.small, color: colors.ink }}>{request.reason}</Text>
      </View>
      <View
        style={{
          marginTop: "auto",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            borderRadius: 999,
            backgroundColor: colors.tagFill,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: late ? colors.red : colors.green,
            }}
          />
          <Text style={{ ...webType.tiny, fontWeight: "600", color: colors.ink }}>{status}</Text>
        </View>
        {yours ? (
          <LiquidButton
            label="Decide"
            fill={colors.ink}
            ink={colors.white}
            active={active}
            size={34}
          />
        ) : (
          <Text style={{ ...webType.tiny, color: INK_MUTED }}>Waiting for a decision</Text>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Nothing on the list: a green sticker card that says so, with what's next when there is
 * something to point at (Due this week: the next deadline after the week).
 */
export function EmptyCard({
  title,
  words,
  next,
}: {
  title: string;
  words: string;
  next?: { label: string; onPress: () => void };
}): JSX.Element {
  const card = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(card, { y: 16, opacity: 0 }, 0.5);
  return (
    <View
      ref={card}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 18,
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: colors.ink,
        backgroundColor: colors.green,
        padding: 26,
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.tagFill,
        }}
      >
        <Ionicons name="checkmark-done" size={26} color={colors.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4, alignItems: "flex-start" }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 27, color: colors.ink }}
        >
          {title}
        </Text>
        <Text style={{ ...webType.body, color: INK_MUTED }}>{words}</Text>
        {next !== undefined ? <NextLink label={next.label} onPress={next.onPress} /> : null}
      </View>
    </View>
  );
}

function NextLink({ label, onPress }: { label: string; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const link = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(link, hovered || focused, { y: -2 });
  return (
    <Pressable
      ref={link}
      accessibilityRole="link"
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        marginTop: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 999,
        backgroundColor: colors.tagFill,
        paddingHorizontal: 12,
        paddingVertical: 7,
      }}
    >
      <Ionicons name="calendar-outline" size={14} color={colors.ink} />
      <Text style={{ ...webType.small, fontWeight: "600", color: colors.ink }}>{label}</Text>
      <Ionicons name="arrow-forward" size={13} color={colors.ink} />
    </Pressable>
  );
}
