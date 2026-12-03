import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentProps, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import type { LogView } from "@/components/logs/log-days";
import { colors, STATUS_COLORS, usePageColors } from "@/components/ui/theme";
import { TASK_STATUS_LABELS } from "@/constants/labels";

import { useHoverLift, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

/**
 * A log on the website: what they did, what's next and what's in the way (a red dot), then the
 * tasks it was about as pills that open the task. `ink`/`muted` let it sit on a pastel or a panel;
 * `query` marks what was searched for.
 */
export function WebLogContent({
  log,
  ink,
  muted,
  query = "",
  onOpenTask,
}: {
  log: LogView;
  ink: string;
  muted: string;
  query?: string;
  onOpenTask?: (taskId: string) => void;
}): JSX.Element {
  const part = (label: string, text: string | undefined, warn = false) =>
    text === undefined || text === "" ? null : (
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {warn ? (
            <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: colors.red }} />
          ) : null}
          <Text
            style={{
              ...webType.tiny,
              fontWeight: "700",
              letterSpacing: 0.5,
              textTransform: "uppercase",
              color: warn ? ink : muted,
            }}
          >
            {label}
          </Text>
        </View>
        <Text style={{ ...webType.body, fontSize: 15, lineHeight: 23, color: ink }}>
          <Marked text={text} query={query} />
        </Text>
      </View>
    );
  return (
    <View style={{ gap: 12 }}>
      {log.isWeekend ? (
        <Text style={{ ...webType.body, fontSize: 15, lineHeight: 23, color: ink }}>
          <Marked text={log.done} query={query} />
        </Text>
      ) : (
        <>
          {part("Did", log.done)}
          {part("Next", log.next)}
          {part("Blocked by", log.blockers, true)}
        </>
      )}
      {log.tasks.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {log.tasks.map((task) => (
            <TaskPill
              key={task._id}
              title={task.title}
              query={query}
              status={task.status}
              onPress={onOpenTask ? () => onOpenTask(task._id) : undefined}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The words, with what was searched for marked: solid yellow under black ink (a sticker, so it
 * reads the same in both themes).
 */
function Marked({ text, query }: { text: string; query: string }): JSX.Element {
  const needle = query.trim().toLowerCase();
  if (needle === "") return <>{text}</>;
  const parts: { words: string; hit: boolean }[] = [];
  const lower = text.toLowerCase();
  let at = 0;
  for (let hit = lower.indexOf(needle); hit !== -1; hit = lower.indexOf(needle, at)) {
    if (hit > at) parts.push({ words: text.slice(at, hit), hit: false });
    parts.push({ words: text.slice(hit, hit + needle.length), hit: true });
    at = hit + needle.length;
  }
  if (at < text.length) parts.push({ words: text.slice(at), hit: false });
  return (
    <>
      {parts.map((part, i) =>
        part.hit ? (
          <Text
            key={i}
            style={{ backgroundColor: colors.yellow, color: colors.ink, borderRadius: 3 }}
          >
            {part.words}
          </Text>
        ) : (
          part.words
        )
      )}
    </>
  );
}

/** Each task status's icon on its tile (the Tasktally pin's attachment icons). */
const STATUS_ICONS: Record<
  LogView["tasks"][number]["status"],
  ComponentProps<typeof Ionicons>["name"]
> = {
  proposed: "bulb-outline",
  declined: "close-outline",
  todo: "ellipse-outline",
  in_progress: "play-outline",
  blocked: "pause-outline",
  in_peer_review: "git-pull-request-outline",
  submitted: "cloud-upload-outline",
  verified: "checkmark",
  changes_requested: "refresh-outline",
};

/**
 * A task the log was about, as the Tasktally pin's attachment: its status as a coloured icon,
 * its title and status, and an open icon; the edge darkens and it lifts a little on hover or
 * focus, and it opens the task (Enter too).
 */
function TaskPill({
  title,
  query,
  status,
  onPress,
}: {
  title: string;
  query: string;
  status: LogView["tasks"][number]["status"];
  onPress?: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = (hovered || focused) && onPress !== undefined;
  const tile = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(tile);
  const [rest] = useState(c.hairline);
  useTweenTo(tile, { borderColor: active ? c.text : c.hairline }, 0.2);
  useHoverLift(tile, active, { y: -1 });
  const look = STATUS_COLORS[status];
  return (
    <Pressable
      ref={tile}
      accessibilityRole={onPress ? "link" : undefined}
      accessibilityLabel={`${title}, ${TASK_STATUS_LABELS[status]}${onPress ? ". Opens the task" : ""}`}
      disabled={onPress === undefined}
      onPress={onPress}
      {...(onPress !== undefined ? pressOnEnter(onPress) : {})}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minWidth: 200,
        maxWidth: 320,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: c.page,
        paddingHorizontal: 10,
        paddingVertical: 8,
      }}
    >
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          backgroundColor: look.fill,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={STATUS_ICONS[status]} size={15} color={look.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...webType.small, fontWeight: "600", color: c.text }}>
          <Marked text={title} query={query} />
        </Text>
        <Text style={{ ...webType.tiny, fontSize: 11, color: c.muted }}>
          {TASK_STATUS_LABELS[status]}
        </Text>
      </View>
      {onPress !== undefined ? <Ionicons name="open-outline" size={15} color={c.muted} /> : null}
    </Pressable>
  );
}
