import { useId, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";

import { formatDeadline, relativeDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { isOverdue } from "@/components/board/board-stats";
import { colors, STATUS_COLORS, usePageColors, type PageColors } from "@/components/ui/theme";

import { useGrowIn, useHoverLift } from "../motion";
import { webType } from "../web-theme";

import { along, barOf, timelineSpan, wasLate, type Span } from "./person-data";
import { CardTitle, PanelCard } from "./person-parts";

const ROW = 34;
const ROW_GAP = 10;
const AXIS = 22;
const CHIP_ROW = 26;

/**
 * "Deadlines", after the AIZCRM pin's weekly tasks: each of their tasks as a bar in its status
 * colour from when it was set to its deadline (a verified one, to when it was verified), the days
 * since a missed deadline hatched in red, a line for today and a dashed one for the feature's own
 * deadline, and the weeks along the bottom. The task under the mouse anywhere lifts here too.
 */
export function DeadlinesCard({
  owns,
  featureDeadline,
  picked,
  now,
  onPick,
  onOpen,
}: {
  owns: TaskView[];
  featureDeadline: number;
  picked: string | null;
  now: number;
  onPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const span = timelineSpan(owns, featureDeadline, now);
  const late = owns.filter((task) => wasLate(task, now)).length;
  const today = along(span, now);
  const featureAt = along(span, featureDeadline);
  // The two chips share a row unless they'd run into each other.
  const apart = Math.abs(today - featureAt) > 0.18;
  const chipRows = apart ? 1 : 2;
  const summary = `Deadlines: ${owns
    .map((task) =>
      task.deadline === undefined
        ? `${task.title}, no deadline`
        : `${task.title}, due ${formatDeadline(task.deadline, now)}${
            isOverdue(task, now) ? `, ${relativeDay(task.deadline, now)}` : ""
          }`
    )
    .join("; ")}. The feature is due ${formatDeadline(featureDeadline, now)}.`;

  return (
    <PanelCard>
      <CardTitle title="Deadlines" detail={`${owns.length - late} on time · ${late} late`} />
      <View
        role="img"
        aria-label={summary}
        style={{
          paddingTop: chipRows * CHIP_ROW + 4,
          height: chipRows * CHIP_ROW + 4 + owns.length * (ROW + ROW_GAP) + AXIS,
        }}
      >
        <View style={[StyleSheet.absoluteFill, { top: chipRows * CHIP_ROW + 4, bottom: AXIS }]}>
          {span.ticks.map((tick) => (
            <View
              key={tick}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${along(span, tick) * 100}%`,
                borderLeftWidth: 1,
                borderStyle: "dashed",
                borderColor: c.hairline,
              }}
            />
          ))}
        </View>
        {owns.map((task, index) => (
          <TimelineRow
            key={task._id}
            c={c}
            task={task}
            span={span}
            index={index}
            picked={picked === task._id}
            now={now}
            onPick={onPick}
            onOpen={onOpen}
          />
        ))}
        {/* The lines first, then their chips over them (each layer of its own: React Native Web
            gives every view a z-index of 0, so a chip can't rise above a later sibling's line). */}
        <View style={[StyleSheet.absoluteFill, styles.passThrough]}>
          <MarkerLine c={c} at={featureAt} row={apart ? 0 : 1} dashed />
          <MarkerLine c={c} at={today} row={0} />
        </View>
        <View style={[StyleSheet.absoluteFill, styles.passThrough]}>
          <MarkerChip
            c={c}
            at={featureAt}
            row={apart ? 0 : 1}
            label={`Feature due ${formatDeadline(featureDeadline, now)}`}
            dashed
          />
          <MarkerChip c={c} at={today} row={0} label="Today" />
        </View>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: AXIS - 6 }}>
          {span.ticks.map((tick) => (
            <Anchored key={tick} at={along(span, tick)}>
              {/* In a box of its own, so it sizes to its words (a bare text would wrap). */}
              <View>
                <Text numberOfLines={1} style={{ ...webType.tiny, fontSize: 11, color: c.muted }}>
                  {formatDeadline(tick, now)}
                </Text>
              </View>
            </Anchored>
          ))}
        </View>
      </View>
    </PanelCard>
  );
}

function TimelineRow({
  c,
  task,
  span,
  index,
  picked,
  now,
  onPick,
  onOpen,
}: {
  c: PageColors;
  task: TaskView;
  span: Span;
  index: number;
  picked: boolean;
  now: number;
  onPick: (taskId: string | null) => void;
  onOpen: (taskId: string) => void;
}): JSX.Element {
  const bar = useRef<ComponentRef<typeof Pressable>>(null);
  const hatch = `late-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // Its place in the line-up is settled on first show, so a live reorder doesn't replay it.
  const [delay] = useState(0.1 + index * 0.07);
  useGrowIn(bar, delay);
  useHoverLift(bar, picked, {
    y: -2,
    shadow: { rest: "0 0 0 rgba(0,0,0,0)", lifted: "0 6px 14px rgba(0,0,0,0.22)" },
  });
  const { start, end } = barOf(task);
  const left = along(span, start);
  const right = along(span, end);
  const late = isOverdue(task, now) && task.deadline !== undefined;
  const status = STATUS_COLORS[task.status];

  return (
    <View style={{ height: ROW, marginBottom: ROW_GAP }}>
      {/* Hover only (and a click to open): the chart is read as one picture. */}
      <Pressable
        ref={bar}
        accessible={false}
        focusable={false}
        tabIndex={-1}
        onHoverIn={() => onPick(task._id)}
        onHoverOut={() => onPick(null)}
        onPress={() => onOpen(task._id)}
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: `${left * 100}%`,
          width: `${Math.max(right - left, 0) * 100}%`,
          minWidth: 28,
          borderRadius: 999,
          backgroundColor: status.fill,
          // A pale status (to do's cream) still shows on the light page. The bars are stickers,
          // the same in both themes, so their edge is the ink's.
          borderWidth: 1,
          borderColor: "rgba(17,17,17,0.22)",
          justifyContent: "center",
          paddingHorizontal: 12,
          overflow: "hidden",
          zIndex: 1,
        }}
      >
        <Text numberOfLines={1} style={{ ...webType.tiny, fontWeight: "600", color: status.ink }}>
          {task.title}
        </Text>
      </Pressable>
      {late && task.deadline !== undefined ? (
        <View
          style={{
            position: "absolute",
            top: 4,
            bottom: 4,
            left: `${along(span, task.deadline) * 100}%`,
            width: `${(along(span, now) - along(span, task.deadline)) * 100}%`,
            borderTopRightRadius: 999,
            borderBottomRightRadius: 999,
            overflow: "hidden",
            opacity: 0.75,
          }}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern
                id={hatch}
                patternUnits="userSpaceOnUse"
                width={8}
                height={8}
                patternTransform="rotate(45)"
              >
                <Rect x={0} y={0} width={4} height={8} fill={colors.red} />
              </Pattern>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${hatch})`} />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

/** A vertical line across the rows, from under its chip's row (row 0, or the one under it). */
function MarkerLine({
  c,
  at,
  row,
  dashed = false,
}: {
  c: PageColors;
  at: number;
  row: number;
  dashed?: boolean;
}): JSX.Element {
  return (
    <View
      style={{
        position: "absolute",
        top: row * CHIP_ROW + 10,
        bottom: AXIS - 2,
        left: `${at * 100}%`,
        borderLeftWidth: 2,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: dashed ? c.muted : c.text,
      }}
    />
  );
}

/** A line's chip: "Today" filled with the text colour, the feature's deadline quieter. */
function MarkerChip({
  c,
  at,
  row,
  label,
  dashed = false,
}: {
  c: PageColors;
  at: number;
  row: number;
  label: string;
  dashed?: boolean;
}): JSX.Element {
  return (
    <View style={{ position: "absolute", top: row * CHIP_ROW, left: 0, right: 0 }}>
      <Anchored at={at}>
        <View
          style={{
            borderRadius: 999,
            paddingHorizontal: 9,
            paddingVertical: 3,
            backgroundColor: dashed ? c.panelHigh : c.text,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              ...webType.tiny,
              fontSize: 11,
              fontWeight: "700",
              color: dashed ? c.text : c.page,
            }}
          >
            {label}
          </Text>
        </View>
      </Anchored>
    </View>
  );
}

/**
 * Puts its child at `at` (a share of the width): centred on it, or kept inside the edge near
 * either end (a zero-wide box there, the child overflowing to one side or both).
 */
function Anchored({ at, children }: { at: number; children: React.ReactNode }): JSX.Element {
  return (
    <View
      style={[
        styles.anchor,
        {
          left: `${at * 100}%`,
          alignItems: at < 0.08 ? "flex-start" : at > 0.88 ? "flex-end" : "center",
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  passThrough: { pointerEvents: "none" },
  anchor: { position: "absolute", top: 0, width: 0, pointerEvents: "none" },
});
