import { useId, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from "react-native-svg";

import { formatDeadline } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { isOverdue, plural } from "@/components/board/board-stats";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";

import { useEnterFrom, useTweenTo } from "../motion";
import { webFont, webType } from "../web-theme";

import { countdown } from "./person-data";
import { CardTitle, PanelCard, RoundButton } from "./person-parts";

/** At most this many bars keep their date under them (more would run into each other). */
const DATED_BARS = 7;

/**
 * "Progress", after the Crextio pin's thin bars and AIZCRM's striped ones with one picked out:
 * their tasks' average in large type, then a bar per task filled to its progress over a striped
 * track, its deadline under it (red when late). The task under the mouse anywhere on the page
 * turns yellow here, with its name and number above it. A click opens the task.
 */
export function ProgressCard({
  owns,
  percent,
  verified,
  picked,
  now,
  onPick,
  onOpen,
}: {
  owns: TaskView[];
  percent: number;
  verified: number;
  picked: string | null;
  now: number;
  onPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const summary = `Progress by task: ${owns
    .map((task) => `${task.title}, ${shown(task)} percent`)
    .join("; ")}.`;
  return (
    <PanelCard style={{ flex: 1, minWidth: 0 }}>
      <CardTitle title="Progress" />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text
          style={{
            fontFamily: webFont,
            fontSize: 44,
            lineHeight: 48,
            fontWeight: "300",
            letterSpacing: -1.5,
            color: c.text,
          }}
        >
          {percent}%
        </Text>
        <Text style={{ ...webType.tiny, color: c.muted }}>
          across {plural(owns.length, "task")}
          {"\n"}
          {verified} verified
        </Text>
      </View>
      <View
        role="img"
        aria-label={summary}
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-around",
          // Closer together when there are many, so each keeps some width.
          gap: owns.length > 10 ? 4 : 10,
          height: 158,
          paddingTop: 30,
        }}
      >
        {owns.map((task, index) => (
          <Bar
            key={task._id}
            c={c}
            task={task}
            index={index}
            total={owns.length}
            dated={owns.length <= DATED_BARS}
            picked={picked === task._id}
            now={now}
            onPick={onPick}
            onOpen={onOpen}
          />
        ))}
      </View>
    </PanelCard>
  );
}

/** A task's progress as the bars show it (a verified task is 100). */
function shown(task: TaskView): number {
  return task.status === "verified" ? 100 : Math.max(0, Math.min(100, Math.round(task.progress)));
}

function Bar({
  c,
  task,
  index,
  total,
  dated,
  picked,
  now,
  onPick,
  onOpen,
}: {
  c: PageColors;
  task: TaskView;
  index: number;
  total: number;
  dated: boolean;
  picked: boolean;
  now: number;
  onPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const fill = useRef<ComponentRef<typeof View>>(null);
  const stripes = `bar-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const percent = shown(task);
  const tone = picked ? colors.yellow : task.status === "verified" ? colors.green : c.text;
  // GSAP owns the fill's colour from the first render (React gives only its start), and grows it
  // up from the bottom when the card first appears, one bar after another.
  const [startTone] = useState(tone);
  useTweenTo(fill, { backgroundColor: tone }, 0.25);
  // Its place in the line-up is settled on first show, so a live reorder doesn't replay it.
  const [delay] = useState(0.1 + index * 0.07);
  useEnterFrom(fill, { scaleY: 0 }, 0.8, delay);
  const late = isOverdue(task, now);

  return (
    // Hover only (and a click to open): the card's chart is read as one picture, and each task's
    // own card below is the stop for the keyboard.
    <Pressable
      accessible={false}
      focusable={false}
      tabIndex={-1}
      onHoverIn={() => onPick(task._id)}
      onHoverOut={() => onPick(null)}
      onPress={() => onOpen(task._id)}
      style={{ flex: 1, height: "100%", alignItems: "center", gap: 8, maxWidth: 64 }}
    >
      {picked ? (
        <Tip
          title={task.title}
          percent={percent}
          // Labels near either end of the row run inwards, so they stay inside the card.
          side={tipSide(index, total)}
        />
      ) : null}
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 30,
          borderRadius: 12,
          overflow: "hidden",
          justifyContent: "flex-end",
        }}
      >
        <View style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern
                id={stripes}
                patternUnits="userSpaceOnUse"
                width={10}
                height={10}
                patternTransform="rotate(45)"
              >
                <Rect x={0} y={0} width={5} height={10} fill={c.panelHigh} />
              </Pattern>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${stripes})`} />
          </Svg>
        </View>
        <View
          ref={fill}
          style={{
            height: `${Math.max(percent, 4)}%`,
            borderRadius: 12,
            backgroundColor: startTone,
            transformOrigin: "50% 100%",
          }}
        />
      </View>
      {dated ? (
        <Text
          numberOfLines={1}
          style={{
            ...webType.tiny,
            fontSize: 11,
            fontWeight: "600",
            color: late ? c.danger : c.muted,
          }}
        >
          {task.deadline !== undefined ? formatDeadline(task.deadline, now) : "–"}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Which way a bar's label runs: inwards near either end of the row (so it stays inside the card),
 * centred in the middle.
 */
function tipSide(index: number, total: number): "start" | "middle" | "end" {
  if (total < 2) return "middle";
  const along = index / (total - 1);
  return along < 0.25 ? "start" : along > 0.75 ? "end" : "middle";
}

/** The yellow label over the picked bar (it fades up into place). */
function Tip({
  title,
  percent,
  side,
}: {
  title: string;
  percent: number;
  side: "start" | "middle" | "end";
}): JSX.Element {
  const tip = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(tip, { opacity: 0, y: 4 }, 0.2);
  return (
    <View
      style={[
        styles.tip,
        { alignItems: side === "start" ? "flex-start" : side === "end" ? "flex-end" : "center" },
      ]}
    >
      <View
        ref={tip}
        style={{
          borderRadius: 999,
          paddingHorizontal: 9,
          paddingVertical: 4,
          backgroundColor: colors.yellow,
          maxWidth: 220,
        }}
      >
        <Text
          numberOfLines={1}
          style={{ ...webType.tiny, fontSize: 11, fontWeight: "700", color: colors.ink }}
        >
          {title} · {percent}%
        </Text>
      </View>
    </View>
  );
}

/**
 * "Next deadline", after the Crextio pin's time tracker: a ring for their most urgent open task,
 * filled by how much of its time has gone (red and full once late), with the days left or late
 * in the middle; the ring's buttons step through their open tasks by deadline. Once every task is
 * verified the ring is green.
 */
export function NextDeadlineCard({
  open,
  at,
  now,
  onStep,
  onOpen,
}: {
  /** Their open tasks, the most urgent first. */
  open: TaskView[];
  at: number;
  now: number;
  onStep: (by: number) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const task = open[at] as TaskView | undefined;
  const count = task === undefined ? null : countdown(task, now);
  const done = task === undefined;
  const late = count !== null && count.late > 0;
  const big = done
    ? "All"
    : count === null
      ? "–"
      : late
        ? `${count.late}d`
        : count.left === 0
          ? "Today"
          : `${count.left}d`;
  const small = done ? "verified" : late ? "late" : count?.left === 0 ? "due" : "left";
  const spoken = done
    ? "Every task verified"
    : count === null
      ? `${task.title}: no deadline`
      : late
        ? `${task.title}: ${plural(count.late, "day")} late`
        : count.left === 0
          ? `${task.title}: due today`
          : `${task.title}: due in ${plural(count.left, "day")}, ${Math.round(count.used * 100)} percent of its time gone`;

  return (
    <PanelCard style={{ width: 250, alignItems: "center" }}>
      <View style={{ alignSelf: "stretch" }}>
        <CardTitle
          title="Next deadline"
          action={
            task !== undefined ? (
              <RoundButton
                icon="arrow-forward"
                turn
                link
                label={`Open ${task.title}`}
                onPress={() => onOpen(task._id)}
              />
            ) : null
          }
        />
      </View>
      <Dial
        c={c}
        // A new task's arc sweeps in afresh.
        key={task?._id ?? "done"}
        used={done ? 1 : (count?.used ?? 0)}
        tone={done ? colors.green : late ? colors.red : colors.yellow}
        big={big}
        small={small}
        late={late}
        spoken={spoken}
      />
      <Text
        numberOfLines={2}
        style={{ ...webType.small, fontWeight: "600", color: c.text, textAlign: "center" }}
      >
        {task?.title ?? "Nothing left to do here"}
      </Text>
      {open.length > 1 ? (
        <View
          style={{
            alignSelf: "stretch",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ ...webType.tiny, fontSize: 11, color: c.muted }}>
            {at + 1} of {open.length} open
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <RoundButton
              icon="chevron-back"
              label="Earlier deadline"
              disabled={at === 0}
              onPress={() => onStep(-1)}
            />
            <RoundButton
              icon="chevron-forward"
              label="Later deadline"
              disabled={at === open.length - 1}
              onPress={() => onStep(1)}
            />
          </View>
        </View>
      ) : null}
    </PanelCard>
  );
}

const SIZE = 168;
const RADIUS = 70;

/** The arc from twelve o'clock, clockwise, for `used` of the way round (a whole ring at 1). */
function arcPath(used: number): string {
  const share = Math.max(0.02, Math.min(1, used));
  const middle = SIZE / 2;
  const top = middle - RADIUS;
  if (share >= 0.999) {
    return `M ${middle} ${top} A ${RADIUS} ${RADIUS} 0 1 1 ${middle} ${middle + RADIUS} A ${RADIUS} ${RADIUS} 0 1 1 ${middle} ${top}`;
  }
  const angle = share * 2 * Math.PI;
  const x = middle + RADIUS * Math.sin(angle);
  const y = middle - RADIUS * Math.cos(angle);
  return `M ${middle} ${top} A ${RADIUS} ${RADIUS} 0 ${share > 0.5 ? 1 : 0} 1 ${x} ${y}`;
}
const TICKS = Array.from({ length: 48 }, (_, k) => {
  const angle = (k / 48) * 2 * Math.PI;
  const outer = 82;
  const inner = k % 4 === 0 ? 76 : 79;
  return {
    x1: SIZE / 2 + outer * Math.cos(angle),
    y1: SIZE / 2 + outer * Math.sin(angle),
    x2: SIZE / 2 + inner * Math.cos(angle),
    y2: SIZE / 2 + inner * Math.sin(angle),
  };
});

/** The ring itself: ticks round the edge, a track, and the arc (it sweeps round as it appears). */
function Dial({
  c,
  used,
  tone,
  big,
  small,
  late,
  spoken,
}: {
  c: PageColors;
  used: number;
  tone: string;
  big: string;
  small: string;
  late: boolean;
  spoken: string;
}): JSX.Element {
  const arc = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(arc, { rotation: -120, opacity: 0 }, 0.6);
  return (
    <View role="img" aria-label={spoken} style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        {TICKS.map((tick, k) => (
          <Line key={k} {...tick} stroke={c.muted} strokeWidth={1.2} strokeOpacity={0.5} />
        ))}
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={c.panelHigh}
          strokeWidth={14}
        />
      </Svg>
      <View ref={arc} style={StyleSheet.absoluteFill}>
        <Svg width={SIZE} height={SIZE}>
          <Path
            d={arcPath(used)}
            fill="none"
            stroke={tone}
            strokeWidth={14}
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Text
          style={{
            fontFamily: webFont,
            fontSize: big.length > 4 ? 28 : 34,
            lineHeight: 38,
            fontWeight: late ? "500" : "300",
            letterSpacing: -1,
            color: late ? c.danger : c.text,
          }}
        >
          {big}
        </Text>
        <Text style={{ ...webType.tiny, fontSize: 11, color: c.muted }}>{small}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centred over its bar: a zero-wide box at the bar's middle, the label overflowing both ways.
  tip: {
    position: "absolute",
    top: -30,
    left: "50%",
    width: 0,
    pointerEvents: "none",
  },
});
