import { Ionicons } from "@expo/vector-icons";
import type { JSX } from "react";
import { Text, View } from "react-native";

import {
  dayParts,
  excerpt,
  markFor,
  MARK_WORDS,
  spokenDay,
  type DayMark,
  type LogView,
} from "@/components/logs/log-days";
import { MARK_COLORS } from "@/components/logs/mark-colors";
import { usePageColors, type PageColors } from "@/components/ui/theme";

import { webType } from "../web-theme";

import { dayEntry } from "./person-data";
import { CardTitle, PanelCard, RoundButton } from "./person-parts";

/**
 * "This week": their Monday-to-Friday of daily logs, each day with its mark (logged, missed, not
 * yet) and the start of what they wrote, today outlined; the arrow opens all their logs. Under it,
 * where their proof lives (on each task's page).
 */
export function WeekCard({
  week,
  today,
  logs,
  missed,
  name,
  isMe,
  isActive,
  proofLine,
  onOpenLogs,
}: {
  /** Monday to Friday. */
  week: string[];
  today: string;
  logs: readonly LogView[];
  missed: readonly string[];
  /** Their first name. */
  name: string;
  /** The person is the one viewing ("your logs", "you submit"). */
  isMe: boolean;
  /** A deactivated person can't log: today reads as no log, not "Not logged yet". */
  isActive: boolean;
  proofLine: boolean;
  onOpenLogs: () => void;
}): JSX.Element {
  const c = usePageColors();
  const days = week.map((date) => {
    const entry = dayEntry(date, logs, missed);
    const mark = markFor(date, today, entry);
    return { date, log: entry.log, mark: mark === "open" && !isActive ? ("off" as const) : mark };
  });
  const logged = days.filter((day) => day.mark === "logged").length;

  return (
    <PanelCard>
      <CardTitle
        title="This week"
        detail={`${logged} logged`}
        action={
          <RoundButton
            icon="arrow-forward"
            turn
            link
            label={isMe ? "Open your logs" : `Open ${name}'s logs`}
            onPress={onOpenLogs}
          />
        }
      />
      <View role="list" style={{ flexDirection: "row", gap: 8 }}>
        {days.map((day) => (
          <Day
            key={day.date}
            c={c}
            date={day.date}
            mark={day.mark}
            log={day.log}
            isToday={day.date === today}
          />
        ))}
      </View>
      {proofLine ? (
        <Text style={{ ...webType.tiny, color: c.muted }}>
          {isMe ? "The proof you submit" : `The proof ${name} submits`} is on each task&apos;s page,
          with who verified it.
        </Text>
      ) : null}
    </PanelCard>
  );
}

const QUIET: Record<DayMark, string> = {
  logged: "",
  missed: "Missed",
  open: "Not logged yet",
  future: "",
  off: "No log",
};

function Day({
  c,
  date,
  mark,
  log,
  isToday,
}: {
  c: PageColors;
  date: string;
  mark: DayMark;
  log: LogView | null;
  isToday: boolean;
}): JSX.Element {
  const parts = dayParts(date);
  const look = MARK_COLORS[mark];
  const text = log !== null ? excerpt(log.done, 160) : QUIET[mark];
  return (
    <View
      role="listitem"
      aria-label={`${spokenDay(date)}${isToday ? ", today" : ""}: ${MARK_WORDS[mark]}${
        log !== null && text !== "" ? `. ${text}` : ""
      }`}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 118,
        borderRadius: 16,
        borderWidth: isToday ? 1.5 : 1,
        borderColor: isToday ? c.text : c.hairline,
        backgroundColor: c.page,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            ...webType.tiny,
            fontSize: 11,
            fontWeight: "600",
            color: isToday ? c.text : c.muted,
          }}
        >
          {parts.short} {parts.day}
        </Text>
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            backgroundColor: mark === "open" ? "transparent" : look.fill,
            borderWidth: mark === "open" ? 2 : 1,
            borderStyle: mark === "open" ? "dashed" : "solid",
            borderColor: mark === "open" ? c.muted : look.border,
            alignItems: "center",
            justifyContent: "center",
            opacity: mark === "future" || mark === "off" ? 0.45 : 1,
          }}
        >
          {mark === "logged" || mark === "missed" ? (
            <Ionicons name={mark === "logged" ? "checkmark" : "close"} size={13} color={look.ink} />
          ) : null}
        </View>
      </View>
      {text !== "" ? (
        <Text
          numberOfLines={3}
          style={{
            ...webType.tiny,
            lineHeight: 17,
            color: log !== null ? c.text : c.muted,
          }}
        >
          {text}
        </Text>
      ) : null}
    </View>
  );
}
