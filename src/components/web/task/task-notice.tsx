import { Ionicons } from "@expo/vector-icons";
import { useRef, type ComponentRef, type JSX } from "react";
import { Text, View } from "react-native";

import { colors, usePageColors } from "@/components/ui/theme";

import { useEnterFrom } from "../motion";
import { webType } from "../web-theme";

import type { IconName } from "./card-parts";

const TONES: Record<
  "declined" | "waiting" | "late",
  { fill: string; ink: string; icon: IconName }
> = {
  // The late red, deep enough for white words.
  declined: { fill: colors.lateCard, ink: colors.white, icon: "close-circle" },
  waiting: { fill: colors.lavender, ink: colors.ink, icon: "hourglass-outline" },
  late: { fill: colors.yellow, ink: colors.ink, icon: "alert-circle" },
};

/**
 * A notice on the task panel, after GetDone's column headers: a coloured bar with an icon, the
 * label and a white chip, then what it means underneath. A declined proposal (red), a proposal
 * waiting for an admin (lavender), or a task that counts as late (yellow).
 */
export function TaskNotice({
  tone,
  title,
  chip,
  body,
}: {
  tone: keyof typeof TONES;
  title: string;
  chip: string;
  body: string;
}): JSX.Element {
  const c = usePageColors();
  const notice = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(notice, { opacity: 0, y: 10 }, 0.4);
  const { fill, ink, icon } = TONES[tone];
  return (
    <View
      ref={notice}
      accessible
      accessibilityLabel={`${title}. ${body}`}
      style={{ borderRadius: 16, borderWidth: 1, borderColor: c.hairline, overflow: "hidden" }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: fill,
          paddingLeft: 14,
          paddingRight: 12,
          paddingVertical: 10,
        }}
      >
        <Ionicons name={icon} size={18} color={ink} />
        <Text style={{ ...webType.body, flex: 1, fontWeight: "700", color: ink }}>{title}</Text>
        <View
          style={{
            borderRadius: 999,
            backgroundColor: colors.white,
            paddingHorizontal: 10,
            paddingVertical: 3,
          }}
        >
          <Text style={{ ...webType.tiny, fontWeight: "700", color: colors.ink }}>{chip}</Text>
        </View>
      </View>
      <View style={{ backgroundColor: c.panel, paddingHorizontal: 14, paddingVertical: 11 }}>
        <Text selectable style={{ ...webType.small, color: c.muted }}>
          {body}
        </Text>
      </View>
    </View>
  );
}
