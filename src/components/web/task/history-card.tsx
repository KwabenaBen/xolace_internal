import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { formatDeadline, longDay } from "@convex/lib/dates";

import { describeActivity, timeAgo, type ActivityItem } from "@/components/activity/describe";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { useToast } from "@/components/ui/toast";
import { getErrorMessage } from "@/lib/errors";
import { useAnnounce } from "@/lib/use-announce";
import { useNow } from "@/lib/use-now";

import { lookOf } from "../activity/activity-data";
import { useEnterFrom, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { ErrorLine, NoteField, ProofChip, QuoteBox, TaskCard } from "./card-parts";

/** Rows shown before "Show older". */
const FIRST = 8;
/** The most updates the chart shows (the latest). */
const CHART_MAX = 8;
/** The chart's tallest bar (100%), in px. */
const CHART_HEIGHT = 64;
const BAR_FILLS = [
  colors.sky,
  colors.lavender,
  colors.pink,
  colors.peach,
  colors.yellow,
  colors.green,
  colors.rose,
  colors.cream,
];

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/** The proof link an entry carries (asking for a peer review, submitting), if any. */
function proofOf(item: ActivityItem): string | undefined {
  const url = record(item.after).proofUrl;
  return typeof url === "string" && url !== "" ? url : undefined;
}

/** Each update's progress, oldest first: the updates that set a percentage, and submitting. */
function progressPoints(items: ActivityItem[]): { id: string; percent: number; at: number }[] {
  const points = [];
  for (const item of [...items].reverse()) {
    const progress = record(item.after).progress;
    if (
      (item.action === "task.update_posted" || item.action === "task.submitted") &&
      typeof progress === "number" &&
      Number.isFinite(progress)
    ) {
      points.push({
        id: item._id,
        percent: Math.max(0, Math.min(100, Math.round(progress))),
        at: item.timestamp,
      });
    }
  }
  return points.slice(-CHART_MAX);
}

/**
 * A task's history on the website's task panel, after the Task Management pin's "Plan" list and
 * its bar chart: counts (comments, proof links, changes), each update's progress as a bar, a box
 * to comment, and everything that happened, newest first, each row with its colour on the right
 * edge and anything written underneath (a comment bubble, a note on an edge, the proof link).
 * Anyone can comment, except on a declined proposal; comments can't be edited or deleted. The
 * phone keeps its own (task/task-history.tsx).
 */
export function WebHistoryCard({
  taskId,
  canComment,
}: {
  taskId: Id<"tasks">;
  canComment: boolean;
}): JSX.Element {
  const c = usePageColors();
  const now = useNow();
  const items = useQuery(api.activity.forTask, { taskId });
  const [showAll, setShowAll] = useState(false);

  const comments = items?.filter((item) => item.action === "comment.added").length ?? 0;
  const proofs = items?.filter((item) => proofOf(item) !== undefined).length ?? 0;
  const points = items !== undefined ? progressPoints(items) : [];
  const shown = items === undefined ? [] : showAll ? items : items.slice(0, FIRST);

  return (
    <TaskCard c={c} label="History">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{
            flex: 1,
            fontFamily: fonts.extraBold,
            fontSize: 16,
            letterSpacing: -0.3,
            color: c.text,
          }}
        >
          History
        </Text>
        {items !== undefined && items.length > 0 ? (
          <View
            accessible
            accessibilityLabel={`${comments} ${comments === 1 ? "comment" : "comments"}, ${proofs} proof ${proofs === 1 ? "link" : "links"}, ${items.length} ${items.length === 1 ? "change" : "changes"}`}
            style={{ flexDirection: "row", gap: 12 }}
          >
            <Count c={c} icon="chatbubbles-outline" n={comments} />
            <Count c={c} icon="attach-outline" n={proofs} />
            <Count c={c} icon="pulse-outline" n={items.length} />
          </View>
        ) : null}
      </View>

      {points.length >= 2 ? <ProgressChart c={c} points={points} now={now} /> : null}

      {canComment ? <Composer c={c} taskId={taskId} /> : null}

      {items === undefined ? (
        <ActivityIndicator color={c.text} />
      ) : items.length === 0 ? (
        <Text style={{ ...webType.small, color: c.muted }}>Nothing yet.</Text>
      ) : (
        <View role="list" style={{ gap: 6 }}>
          {shown.map((item) => (
            <HistoryRow key={item._id} c={c} item={item} now={now} />
          ))}
        </View>
      )}
      {items !== undefined && items.length > FIRST ? (
        <ShowMore
          c={c}
          label={showAll ? "Show less" : `Show older (${items.length - FIRST})`}
          onPress={() => setShowAll((v) => !v)}
        />
      ) : null}
    </TaskCard>
  );
}

function Count({
  c,
  icon,
  n,
}: {
  c: PageColors;
  icon: "chatbubbles-outline" | "attach-outline" | "pulse-outline";
  n: number;
}): JSX.Element {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={14} color={c.muted} />
      <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>{n}</Text>
    </View>
  );
}

/** Each update's percentage as a pastel bar, its date under it; the bars grow up in turn. */
function ProgressChart({
  c,
  points,
  now,
}: {
  c: PageColors;
  points: { id: string; percent: number; at: number }[];
  now: number;
}): JSX.Element {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>
        Progress, update by update
      </Text>
      <View
        accessible
        accessibilityLabel={`Progress by update: ${points.map((p) => `${p.percent}% on ${longDay(p.at)}`).join(", ")}`}
        style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 4 }}
      >
        {points.map((point, i) => (
          <Bar key={point.id} c={c} point={point} index={i} now={now} />
        ))}
      </View>
    </View>
  );
}

function Bar({
  c,
  point,
  index,
  now,
}: {
  c: PageColors;
  point: { percent: number; at: number };
  index: number;
  now: number;
}): JSX.Element {
  const bar = useRef<ComponentRef<typeof View>>(null);
  // Its first place sets its delay, so a new update shifting the bars doesn't replay them.
  const [delay] = useState(0.05 * index);
  useEnterFrom(bar, { scaleY: 0 }, 0.6, delay);
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 4 }}>
      <Text style={{ ...webType.tiny, fontSize: 11, fontWeight: "700", color: c.text }}>
        {point.percent}%
      </Text>
      <View
        ref={bar}
        style={{
          width: "100%",
          maxWidth: 28,
          height: Math.max(6, (point.percent / 100) * CHART_HEIGHT),
          borderRadius: 10,
          backgroundColor: BAR_FILLS[index % BAR_FILLS.length],
          transformOrigin: "50% 100%",
        }}
      />
      <Text numberOfLines={1} style={{ ...webType.tiny, fontSize: 10, color: c.muted }}>
        {formatDeadline(point.at, now)}
      </Text>
    </View>
  );
}

/** The comment box: a rounded field with an icon, and Post. */
function Composer({ c, taskId }: { c: PageColors; taskId: Id<"tasks"> }): JSX.Element {
  const addComment = useMutation(api.comments.add);
  const toast = useToast();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnounce(error);
  const [hovered, hover] = useHover();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(button);
  const canSend = body.trim() !== "" && !sending;
  useTweenTo(button, { y: canSend && hovered ? -1 : 0 }, 0.2);

  async function send() {
    if (!canSend) return;
    setError(null);
    setSending(true);
    try {
      await addComment({ taskId, body });
      setBody("");
      toast("Comment posted");
    } catch (e) {
      setError(getErrorMessage(e, "Couldn't post your comment. Try again."));
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
        <NoteField
          c={c}
          label="Add a comment"
          value={body}
          onChange={setBody}
          placeholder="Write a comment… (everyone on the team sees it)"
          maxLength={2000}
          icon="chatbubble-ellipses-outline"
        />
        <Pressable
          ref={button}
          accessibilityRole="button"
          accessibilityLabel="Post comment"
          accessibilityState={{ disabled: !canSend, busy: sending }}
          aria-busy={sending}
          disabled={!canSend}
          onPress={() => void send()}
          {...(canSend ? press : {})}
          {...hover}
          style={{
            minWidth: 72,
            minHeight: 44,
            borderRadius: 12,
            backgroundColor: c.accent,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 16,
            opacity: canSend || sending ? 1 : 0.4,
            cursor: canSend ? "pointer" : "not-allowed",
          }}
        >
          {sending ? (
            <ActivityIndicator color={c.accentText} />
          ) : (
            <Text style={{ ...webType.body, fontWeight: "700", color: c.accentText }}>Post</Text>
          )}
        </Pressable>
      </View>
      <ErrorLine c={c} error={error} />
    </View>
  );
}

/**
 * One thing that happened: who (their pastel avatar, or a yellow mark for Cadence itself), the
 * sentence, when (on the right), its colour on the right edge, and anything written underneath.
 */
function HistoryRow({
  c,
  item,
  now,
}: {
  c: PageColors;
  item: ActivityItem;
  now: number;
}): JSX.Element {
  const { who, what, quote, tone } = describeActivity(item, { inTask: true, now });
  const when = timeAgo(item.timestamp, now);
  const proof = proofOf(item);
  const look = lookOf(item, c);
  const [hovered, hover] = useHover();
  const wash = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(wash, { opacity: hovered ? 1 : 0 }, 0.2);
  return (
    <View
      role="listitem"
      onPointerEnter={hover.onHoverIn}
      onPointerLeave={hover.onHoverOut}
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
        borderRadius: 14,
        backgroundColor: c.page,
        paddingHorizontal: 12,
        paddingVertical: 10,
        overflow: "hidden",
      }}
    >
      <View
        ref={wash}
        style={[StyleSheet.absoluteFill, { opacity: 0, backgroundColor: c.panelRaised }]}
      />
      <View
        style={{
          position: "absolute",
          right: 0,
          top: 10,
          bottom: 10,
          width: 4,
          borderTopLeftRadius: 4,
          borderBottomLeftRadius: 4,
          backgroundColor: look.fill,
        }}
      />
      {item.actor !== null ? (
        <Avatar size={30} fill={pastelFor(item.actor._id)} name={item.actor.name} />
      ) : (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 999,
            backgroundColor: colors.yellow,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="time-outline" size={15} color={colors.ink} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <Text style={{ ...webType.body, color: c.text }}>
          <Text style={{ fontWeight: "700" }}>{who}</Text> {what}
        </Text>
        {quote !== undefined ? (
          tone === "comment" ? (
            <View
              style={{
                alignSelf: "flex-start",
                maxWidth: "100%",
                borderRadius: 14,
                borderBottomLeftRadius: 4,
                borderWidth: 1,
                borderColor: c.hairline,
                backgroundColor: c.panel,
                paddingHorizontal: 12,
                paddingVertical: 9,
              }}
            >
              <Text selectable style={{ ...webType.body, color: c.text }}>
                {quote}
              </Text>
            </View>
          ) : (
            <QuoteBox
              c={c}
              text={quote}
              edge={tone === "warning" ? colors.orange : tone === "good" ? colors.green : undefined}
            />
          )
        ) : null}
        {proof !== undefined ? <ProofChip c={c} url={proof} /> : null}
      </View>
      <Text
        style={{
          ...webType.tiny,
          fontSize: 11,
          fontWeight: "600",
          color: c.muted,
          paddingRight: 8,
        }}
      >
        {when}
      </Text>
    </View>
  );
}

function ShowMore({
  c,
  label,
  onPress,
}: {
  c: PageColors;
  label: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...hover}
      style={{ alignSelf: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}
    >
      <Text
        style={{
          ...webType.tiny,
          fontWeight: "600",
          color: hovered ? c.text : c.muted,
          textDecorationLine: hovered ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
