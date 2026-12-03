import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { calendarDaysBetween, formatDeadline, relativeDay } from "@convex/lib/dates";

import { plural } from "@/components/board/board-stats";
import { colors, fonts } from "@/components/ui/theme";

import { useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import type { GoingLive } from "./admin-data";

/** How many features the card lists; the rest are on the Board. */
const SHOWN = 5;

/**
 * "Going live" on the website's Admin page, after the Crextio pin's dark checklist: how many of the
 * features in the works are ready ("1/4"), then each, closest to live first. A ready one (every
 * task verified) gets a yellow tick and says to mark it as live; the rest show how many tasks are
 * verified. Each opens the feature page, where Mark as live is. A dark sticker in both themes, like
 * the Board's "Next up".
 */
export function GoingLiveCard({
  features,
  now,
  onOpenFeature,
  onOpenBoard,
}: {
  features: GoingLive[];
  now: number;
  onOpenFeature: (featureId: string) => void;
  onOpenBoard: () => void;
}): JSX.Element {
  const ready = features.filter((entry) => entry.ready).length;
  const rest = features.length - SHOWN;
  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.panel12,
        backgroundColor: colors.holoCard,
        padding: 18,
        gap: 6,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: 6,
        }}
      >
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.bold, fontSize: 17, color: colors.white }}
        >
          Going live
        </Text>
        <Text
          accessibilityLabel={`${ready} of ${plural(features.length, "feature")} ready`}
          style={{
            fontFamily: fonts.semibold,
            fontSize: 30,
            letterSpacing: -1,
            color: colors.white,
          }}
        >
          {ready}/{features.length}
        </Text>
      </View>
      {features.length === 0 ? (
        <Text style={{ ...webType.small, color: colors.ink75White }}>
          Nothing in the works yet. Features show up here as their tasks get verified.
        </Text>
      ) : (
        features
          .slice(0, SHOWN)
          .map((entry) => (
            <GoingLiveRow
              key={entry.group.feature._id}
              entry={entry}
              now={now}
              onOpen={() => onOpenFeature(entry.group.feature._id)}
            />
          ))
      )}
      {rest > 0 ? (
        <MoreLink label={`${plural(rest, "more feature")} on the Board`} onPress={onOpenBoard} />
      ) : null}
    </View>
  );
}

function GoingLiveRow({
  entry,
  now,
  onOpen,
}: {
  entry: GoingLive;
  now: number;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(
    row,
    { backgroundColor: hovered || focused ? colors.panel08 : "rgba(255,255,255,0)" },
    0.2
  );
  const { group, progress, ready } = entry;
  const { feature } = group;
  const late = calendarDaysBetween(now, feature.deadline) < 0;
  const verified = `${progress.verified}/${progress.total} verified`;
  const line = ready
    ? `${verified} · mark as live`
    : `${verified} · ${late ? relativeDay(feature.deadline, now) : `due ${formatDeadline(feature.deadline, now)}`}`;

  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      accessibilityLabel={`${feature.title}: ${ready ? `ready to go live, every task verified. Opens it, where you can mark it as live` : `${progress.verified} of ${plural(progress.total, "task")} verified, due ${formatDeadline(feature.deadline, now)}`}`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderRadius: 12,
        paddingHorizontal: 6,
        paddingVertical: 9,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.panel12,
        }}
      >
        <Ionicons
          name={ready ? "rocket-outline" : "layers-outline"}
          size={16}
          color={colors.white}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: colors.white }}>
          {feature.title}
        </Text>
        <Text
          numberOfLines={1}
          style={{ ...webType.tiny, color: late && !ready ? colors.rose : colors.ink75White }}
        >
          {line}
        </Text>
      </View>
      {ready ? (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.yellow,
          }}
        >
          <Ionicons name="checkmark" size={15} color={colors.ink} />
        </View>
      ) : (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            borderWidth: 2,
            borderColor: colors.panel12,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 9, fontWeight: "700", color: colors.ink75White }}>
            {progress.verified}/{progress.total}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** The link to the rest: brightens and underlines while hovered or focused. */
function MoreLink({ label, onPress }: { label: string; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{ paddingTop: 6, alignSelf: "flex-start" }}
    >
      <Text
        style={{
          ...webType.small,
          color: lit ? colors.white : colors.ink75White,
          textDecorationLine: lit ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
