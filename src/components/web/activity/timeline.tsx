import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX, type ReactNode } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { calendarDaysBetween } from "@convex/lib/dates";

import { entryTarget, timeAgo, type ActivityItem } from "@/components/activity/describe";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, type PageColors } from "@/components/ui/theme";

import { LiquidButton } from "../liquid-button";
import { useEnterFrom, useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, sticky, webType } from "../web-theme";

import {
  clockTime,
  describe,
  lookOf,
  missedDay,
  newestOf,
  sentenceParts,
  type Entry,
  type Waiting,
} from "./activity-data";

/** The time column's width (wide windows), and the line-and-markers column's. */
const TIME_WIDTH = 50;
const SPINE_WIDTH = 40;
const NODE = 34;
const GAP = 10;
/** The "new since you last looked" lime: a sticker colour, the same in both themes. */
const NEW_MARK = colors.lime;

/** A day on the timeline: its heading stays at the top while its changes scroll under it. */
export function DayBlock({
  c,
  label,
  date,
  children,
}: {
  c: PageColors;
  label: string;
  date: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <View>
      <View
        style={{
          ...sticky(0),
          zIndex: 2,
          flexDirection: "row",
          alignItems: "baseline",
          gap: 10,
          paddingTop: 16,
          paddingBottom: 8,
          backgroundColor: c.panel,
        }}
      >
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 17, letterSpacing: -0.3, color: c.text }}
        >
          {label}
        </Text>
        {date !== "" ? <Text style={{ ...webType.small, color: c.muted }}>{date}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** The line under the last change that's new since you last looked. */
export function SinceLine({
  count,
  since,
  wide,
}: {
  count: number;
  since: string;
  wide: boolean;
}): JSX.Element {
  return (
    <View
      role="separator"
      aria-label={`${count} new since you last looked at ${since}. Older changes below.`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 2,
        marginBottom: 16,
        marginLeft: wide ? TIME_WIDTH + GAP : 0,
      }}
    >
      <View style={{ width: 20, height: 2, borderRadius: 2, backgroundColor: NEW_MARK }} />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          borderRadius: 999,
          backgroundColor: NEW_MARK,
          paddingHorizontal: 12,
          paddingVertical: 5,
        }}
      >
        <Ionicons name="arrow-up" size={13} color={colors.ink} />
        <Text style={{ ...webType.tiny, fontWeight: "700", color: colors.ink }}>
          {count} new since you last looked · {since}
        </Text>
      </View>
      <View style={{ flex: 1, height: 2, borderRadius: 2, backgroundColor: NEW_MARK }} />
    </View>
  );
}

type EntryProps = {
  c: PageColors;
  entry: Entry;
  now: number;
  /** Wide windows: the time sits in its own column; narrow, under the sentence. */
  wide: boolean;
  /** The first and last of its day, where the line through the markers starts and stops. */
  first: boolean;
  last: boolean;
  /** New since you last looked (a lime dot by the time). */
  isNew: boolean;
  /** Arrived while the page was open: slides in and flashes lime once. */
  fresh: boolean;
  /** Its place on the page when it first appeared, for the entrance's stagger. */
  index: number;
  /** The feature each task is in (the Board's), for the line under the sentence. */
  featureOf: Map<string, string>;
  /** What still waits on you here, if anything (one button: it opens the task to decide). */
  button: Waiting | undefined;
  onOpenTask: (taskId: string) => void;
  onOpenFeature: (featureId: string) => void;
};

/**
 * One entry on the timeline, after the Activity Log pin: the time on the left, a coloured marker
 * on the line, then the sentence (the task or feature as a tag, the Tasktally pin's "#channel"),
 * the feature and when, and anything written: a comment as a card, a note in a box with a coloured
 * edge, a link as a card. A burst of changes shows as steps under one line; a day's missed logs as
 * one entry with a row per person. The whole entry opens the task (or feature).
 */
export function TimelineEntry(props: EntryProps): JSX.Element {
  const { c, entry, now, wide, first, last, isNew, fresh, index, featureOf, button } = props;
  const newest = newestOf(entry);
  const look = lookOf(newest, c);
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const row = useRef<ComponentRef<typeof View>>(null);
  const body = useRef<ComponentRef<typeof View>>(null);
  const node = useRef<ComponentRef<typeof View>>(null);
  const hint = useRef<ComponentRef<typeof View>>(null);
  const flash = useRef<ComponentRef<typeof View>>(null);
  // The stagger is fixed when the entry first appears: one moving down a place mustn't replay it.
  const [delay] = useState(fresh ? 0 : Math.min(index, 8) * 0.035);
  const [firstFill] = useState(c.panel);
  useEnterFrom(row, { y: fresh ? -14 : 12, opacity: 0 }, 0.5, delay);
  useEnterFrom(flash, { opacity: fresh ? 0.85 : 0 }, 2.4);
  useTweenTo(body, { backgroundColor: active ? c.panelRaised : c.panel }, 0.25);
  useTweenTo(node, { scale: active ? 1.12 : 1 }, 0.3);
  useTweenTo(hint, { opacity: active ? 1 : 0, x: active ? 0 : -6 }, 0.25);

  const target = entry.type === "missed" ? null : entryTarget(newest);
  const open = () => {
    if (target?.kind === "task") props.onOpenTask(target.id);
    else if (target?.kind === "feature") props.onOpenFeature(target.id);
  };
  const when = timeAgo(newest.timestamp, now);
  const time = clockTime(newest.timestamp);
  const feature = newest.task !== null ? featureOf.get(newest.task._id) : undefined;
  // Under the sentence: the time (narrow windows), the feature, and how long ago (today only:
  // the day's heading says the rest).
  const meta = [
    ...(!wide ? [time] : []),
    ...(feature !== undefined ? [feature] : []),
    ...(calendarDaysBetween(newest.timestamp, now) === 0 ? [when] : []),
  ];
  const label = `${spokenEntry(entry, now, when)}${button !== undefined ? ` ${button.verb}: ${button.hint}.` : ""}`;
  // Links sent with a review or a submission, oldest first: each its own link, so they sit
  // under the entry's (a link inside a link is one a screen reader can't reach).
  const proofs: { key: string; url: string; review: boolean }[] = [];
  for (const item of entry.type === "one"
    ? [entry.item]
    : entry.type === "steps"
      ? [...entry.items].reverse()
      : []) {
    const proof = proofOf(item);
    if (proof !== null) proofs.push({ key: item._id, ...proof });
  }

  return (
    <View ref={row} style={{ flexDirection: "row", gap: GAP }}>
      {wide ? (
        <View
          style={{
            width: TIME_WIDTH,
            flexDirection: "row",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 5,
            height: 24,
            marginTop: 9,
          }}
        >
          {isNew ? <NewDot /> : null}
          <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>{time}</Text>
        </View>
      ) : null}
      <View style={{ width: SPINE_WIDTH, alignItems: "center" }}>
        {!(first && last) ? (
          <View
            style={{
              position: "absolute",
              width: 2,
              backgroundColor: c.hairline,
              top: first ? NODE / 2 + 4 : 0,
              ...(last ? { height: NODE / 2 + 4 } : { bottom: 0 }),
            }}
          />
        ) : null}
        <View
          ref={node}
          style={{
            width: NODE,
            height: NODE,
            borderRadius: NODE / 2,
            marginTop: 4,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: look.fill,
            boxShadow: `0px 0px 0px 4px ${c.panel}`,
          }}
        >
          <Ionicons name={look.icon} size={16} color={look.ink} />
        </View>
      </View>
      <View
        ref={body}
        style={{
          flex: 1,
          minWidth: 0,
          borderRadius: 16,
          marginLeft: -2,
          paddingBottom: 18,
          backgroundColor: firstFill,
        }}
      >
        <View
          ref={flash}
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 16, backgroundColor: NEW_MARK, opacity: 0 },
          ]}
        />
        <Pressable
          accessibilityRole={target !== null ? "link" : undefined}
          accessibilityLabel={label}
          accessibilityHint={
            target === null
              ? undefined
              : target.kind === "feature"
                ? "Opens the feature"
                : "Opens the task"
          }
          disabled={target === null}
          onPress={open}
          {...(target !== null ? pressOnEnter(open) : {})}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...hover}
          style={{ paddingTop: 6, paddingHorizontal: 12 }}
        >
          {target !== null ? (
            <View
              ref={hint}
              aria-hidden
              style={{
                position: "absolute",
                top: 9,
                right: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                opacity: 0,
              }}
            >
              <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>
                Open {target.kind}
              </Text>
              <Ionicons name="arrow-forward" size={12} color={c.muted} />
            </View>
          ) : null}

          <Headline c={c} entry={entry} now={now} />
          {meta.length > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 }}>
              {!wide && isNew ? <NewDot /> : null}
              <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted, flexShrink: 1 }}>
                {meta.join(" · ")}
              </Text>
            </View>
          ) : null}

          {entry.type === "one" ? <Extras c={c} item={entry.item} now={now} burst={false} /> : null}
          {entry.type === "steps" ? <Steps c={c} items={entry.items} now={now} /> : null}
          {entry.type === "missed" ? <Missed c={c} items={entry.items} /> : null}
          {button !== undefined && target?.kind === "task" ? (
            <DecisionCue c={c} waiting={button} active={active} />
          ) : null}
        </Pressable>
        {proofs.length > 0 ? (
          <View style={{ paddingHorizontal: 12, marginTop: 10, gap: 8 }}>
            {proofs.map(({ key, url, review }) => (
              <ProofCard key={key} c={c} url={url} review={review} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function NewDot(): JSX.Element {
  return (
    <View
      aria-hidden
      style={{
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: NEW_MARK,
        borderWidth: 1,
        borderColor: "rgba(17,17,17,0.25)",
      }}
    />
  );
}

/** Who (their pastel avatar, or Cadence's yellow clock) and the sentence. */
function Headline({ c, entry, now }: { c: PageColors; entry: Entry; now: number }): JSX.Element {
  const newest = newestOf(entry);
  const { who } = describe(newest, now, false);
  let parts;
  if (entry.type === "steps") {
    parts = [
      { text: "· " },
      { text: newest.task?.title ?? "a task", tag: "task" as const },
      { text: ` · ${entry.items.length} changes`, quiet: true },
    ];
  } else if (entry.type === "missed") {
    parts = [
      { text: `recorded no log for ${missedDay(entry, now)} from ${entry.items.length} people` },
    ];
  } else {
    parts = sentenceParts(describe(newest, now, false).what, newest);
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, paddingRight: 96 }}>
      <View style={{ marginTop: 1 }}>
        {newest.actor !== null ? (
          <Avatar size={22} fill={pastelFor(newest.actor._id)} name={newest.actor.name} />
        ) : (
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: colors.yellow,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="time-outline" size={12} color={colors.ink} />
          </View>
        )}
      </View>
      <Text style={{ ...webType.body, lineHeight: 24, color: c.text, flex: 1 }}>
        <Text style={{ fontWeight: "700" }}>{who}</Text>{" "}
        {parts.map((part, i) =>
          "tag" in part && part.tag !== undefined ? (
            <Text
              key={i}
              style={{
                ...webType.small,
                fontWeight: "600",
                color: c.text,
                borderWidth: 1,
                borderColor: c.hairline,
                backgroundColor: c.page,
                borderRadius: 7,
                paddingHorizontal: 7,
                paddingVertical: 1,
              }}
            >
              {part.text}
            </Text>
          ) : (
            <Text key={i} style={"quiet" in part && part.quiet ? { color: c.muted } : undefined}>
              {part.text}
            </Text>
          )
        )}
      </Text>
    </View>
  );
}

/** What someone wrote with a change: a comment as a card, a note or reason in an edged box. */
function Extras({
  c,
  item,
  now,
  burst,
}: {
  c: PageColors;
  item: ActivityItem;
  now: number;
  burst: boolean;
}): JSX.Element | null {
  const { quote, tone } = describe(item, now, burst);
  if (quote === undefined) return null;
  return (
    <View style={{ gap: 8, marginTop: burst ? 6 : 10 }}>
      {tone === "comment" ? (
        <View
          style={{
            maxWidth: 620,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.hairline,
            backgroundColor: c.page,
            paddingHorizontal: 14,
            paddingVertical: 12,
            gap: 10,
          }}
        >
          <Text selectable style={{ ...webType.body, color: c.text }}>
            {quote}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Ionicons name="chatbubbles-outline" size={13} color={c.muted} />
            <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>
              Reply in the task
            </Text>
          </View>
        </View>
      ) : (
        <View
          style={{
            maxWidth: 620,
            borderRadius: 12,
            borderTopLeftRadius: 6,
            borderBottomLeftRadius: 6,
            borderWidth: 1,
            borderLeftWidth: 3,
            borderColor: c.hairline,
            borderLeftColor:
              tone === "good" ? colors.green : tone === "warning" ? colors.red : c.hairline,
            backgroundColor: c.page,
            paddingHorizontal: 12,
            paddingVertical: burst ? 6 : 9,
          }}
        >
          <Text selectable style={{ ...webType.small, color: c.muted }}>
            {quote}
          </Text>
        </View>
      )}
    </View>
  );
}

/** The link sent with a request for a peer review or for verification. */
function proofOf(item: ActivityItem): { url: string; review: boolean } | null {
  if (item.action !== "task.peer_review_requested" && item.action !== "task.submitted") return null;
  const after = typeof item.after === "object" && item.after !== null ? item.after : {};
  const url = (after as { proofUrl?: unknown }).proofUrl;
  return typeof url === "string" && url !== ""
    ? { url, review: item.action === "task.peer_review_requested" }
    : null;
}

/**
 * A link as a card (the Tasktally pin's attachments): the site in bold first so a long path can't
 * push the real site out of sight, then the rest. Opens in a new tab; only http(s).
 */
function ProofCard({
  c,
  url,
  review,
}: {
  c: PageColors;
  url: string;
  review: boolean;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const [firstBorder] = useState(c.hairline);
  useHoverLift(card, active, { y: -2 });
  useTweenTo(card, { borderColor: active ? c.text : c.hairline }, 0.25);
  const parts = /^https?:\/\/([^/?#]+)(.*)$/i.exec(url);
  const host = parts?.[1] ?? url;
  const rest = parts === null || parts[2] === "/" ? "" : parts[2];
  const openLink = () => {
    if (!/^https?:\/\//i.test(url)) return;
    Linking.openURL(url).catch(() => undefined);
  };
  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`Open the link: ${url}`}
      onPress={openLink}
      {...pressOnEnter(openLink)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        alignSelf: "flex-start",
        maxWidth: "100%",
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: firstBorder,
        backgroundColor: c.page,
        paddingVertical: 8,
        paddingLeft: 8,
        paddingRight: 12,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 9,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: review ? colors.lavender : colors.sky,
        }}
      >
        <Ionicons
          name={review ? "git-branch-outline" : "document-text-outline"}
          size={16}
          color={colors.ink}
        />
      </View>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...webType.small, fontWeight: "700", color: c.text }}>
          {review ? "To review" : "Proof"} · {host}
        </Text>
        {rest !== "" ? (
          <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted }}>
            {rest}
          </Text>
        ) : null}
      </View>
      <Ionicons name="open-outline" size={15} color={c.muted} />
    </Pressable>
  );
}

/** A burst's changes, oldest first so they read as they happened (the Activity Log's steps). */
function Steps({
  c,
  items,
  now,
}: {
  c: PageColors;
  items: ActivityItem[];
  now: number;
}): JSX.Element {
  return (
    <StepList c={c}>
      {[...items].reverse().map((item) => {
        const { what, tone } = describe(item, now, true);
        return (
          <Step
            key={item._id}
            c={c}
            time={clockTime(item.timestamp)}
            tone={tone === "good" ? "good" : tone === "warning" ? "bad" : "plain"}
          >
            <Text style={{ ...webType.small, color: c.text }}>{what}</Text>
            <Extras c={c} item={item} now={now} burst />
          </Step>
        );
      })}
    </StepList>
  );
}

/** A day's missed logs: a row per person, each with a red ✕. */
function Missed({ c, items }: { c: PageColors; items: ActivityItem[] }): JSX.Element {
  return (
    <StepList c={c}>
      {items.map((item) => (
        <Step key={item._id} c={c} tone="bad" narrow>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {item.person !== null ? (
              <Avatar size={22} fill={pastelFor(item.person._id)} name={item.person.name} />
            ) : null}
            <Text numberOfLines={1} style={{ ...webType.small, color: c.text, flexShrink: 1 }}>
              {item.person?.name ?? "Someone"}
            </Text>
            <Ionicons name="close-circle" size={16} color={colors.red} />
          </View>
        </Step>
      ))}
    </StepList>
  );
}

function StepList({ c, children }: { c: PageColors; children: ReactNode }): JSX.Element {
  return (
    <View style={{ marginTop: 8, paddingLeft: 22 }}>
      <View
        style={{
          position: "absolute",
          left: 5,
          top: 6,
          bottom: 14,
          width: 2,
          backgroundColor: c.hairline,
        }}
      />
      {children}
    </View>
  );
}

/** One step: a hollow marker on the branch, its time, and a box with a coloured edge. */
function Step({
  c,
  time,
  tone,
  narrow = false,
  children,
}: {
  c: PageColors;
  time?: string;
  tone: "good" | "bad" | "plain";
  narrow?: boolean;
  children: ReactNode;
}): JSX.Element {
  const edge = tone === "good" ? colors.green : tone === "bad" ? colors.red : c.hairline;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 4 }}>
      <View
        style={{
          position: "absolute",
          left: -22,
          top: 14,
          width: 12,
          height: 12,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: tone === "plain" ? c.muted : edge,
          backgroundColor: c.panel,
        }}
      />
      {time !== undefined ? (
        <Text
          style={{ ...webType.tiny, fontWeight: "600", color: c.muted, width: 38, marginTop: 9 }}
        >
          {time}
        </Text>
      ) : null}
      <View
        style={{
          flex: 1,
          minWidth: 0,
          maxWidth: narrow ? 340 : 560,
          borderRadius: 12,
          borderTopLeftRadius: 6,
          borderBottomLeftRadius: 6,
          borderWidth: 1,
          borderLeftWidth: 3,
          borderColor: c.hairline,
          borderLeftColor: edge,
          backgroundColor: c.page,
          paddingHorizontal: 12,
          paddingVertical: 7,
        }}
      >
        {children}
      </View>
    </View>
  );
}

/**
 * The Tasktally pin's Accept / Reject as one liquid button that fuses while the entry is hovered:
 * part of the entry's link, which opens the task to decide there (so it's a look, not a button
 * of its own, and the entry's label says it).
 */
function DecisionCue({
  c,
  waiting,
  active,
}: {
  c: PageColors;
  waiting: Waiting;
  active: boolean;
}): JSX.Element {
  return (
    <View
      aria-hidden
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
        marginTop: 12,
      }}
    >
      <LiquidButton
        label={waiting.verb}
        fill={c.accent}
        ink={c.accentText}
        active={active}
        size={34}
      />
      <Text style={{ ...webType.tiny, color: c.muted }}>{waiting.hint}</Text>
    </View>
  );
}

/** The whole entry as one sentence for screen readers. */
function spokenEntry(entry: Entry, now: number, when: string): string {
  const newest = newestOf(entry);
  const { who, what, quote } = describe(newest, now, false);
  if (entry.type === "missed") {
    const names = entry.items.map((item) => item.person?.name ?? "someone").join(", ");
    return `Cadence recorded no log for ${missedDay(entry, now)} from ${names}, ${when}.`;
  }
  if (entry.type === "steps") {
    const steps = [...entry.items]
      .reverse()
      .map((item) => describe(item, now, true).what)
      .join("; then ");
    return `${who}, ${entry.items.length} changes to ${newest.task?.title ?? "a task"}: ${steps}. Last ${when}.`;
  }
  return `${who} ${what}, ${when}.${quote !== undefined ? ` “${quote}”` : ""}`;
}
