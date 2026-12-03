import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { calendarDaysBetween, formatDeadline, relativeDay } from "@convex/lib/dates";
import type { FeatureStatus } from "@convex/lib/validators";

import { plural } from "@/components/board/board-stats";
import { FEATURE_COLORS } from "@/components/ui/task-row";
import { fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { FEATURE_STATUS_LABELS } from "@/constants/labels";

import { AvatarStack } from "../board/avatar-stack";
import { ownersOf } from "../board/board-filter";
import { useEnterFrom, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { STAGE_ORDER, type StageFeature } from "./admin-data";

/** Each stage a little narrower than the one above: a funnel, like the reference's. */
const NARROWING = 8;

/**
 * "Features by stage" on the website's Admin page, after the Salesforce pin's stage funnel and the
 * Crextio pin's opening list: Planned, In progress, Internal testing and Shipped, each a row a
 * little narrower than the last, with its count. Opening a stage lists its features (owners, when
 * due, how far along, how many verified); each opens the feature page.
 */
export function StageFunnel({
  stages,
  now,
  onOpenFeature,
}: {
  stages: Record<FeatureStatus, StageFeature[]>;
  now: number;
  onOpenFeature: (featureId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  // In progress opens first (else the first stage with anything in it).
  const [open, setOpen] = useState<ReadonlySet<FeatureStatus>>(() => {
    const first =
      stages.in_progress.length > 0
        ? "in_progress"
        : STAGE_ORDER.find((stage) => stages[stage].length > 0);
    return new Set(first !== undefined ? [first] : []);
  });
  const total = STAGE_ORDER.reduce((sum, stage) => sum + stages[stage].length, 0);
  const toggle = (stage: FeatureStatus) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(stage)) next.delete(stage);
      else next.add(stage);
      return next;
    });

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 20, letterSpacing: -0.4, color: c.text }}
        >
          Features by stage
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>{total}</Text>
      </View>
      <View style={{ alignItems: "center", gap: 8 }}>
        {STAGE_ORDER.map((stage, i) => (
          <Stage
            key={stage}
            c={c}
            stage={stage}
            features={stages[stage]}
            width={`${100 - i * NARROWING}%`}
            open={open.has(stage)}
            onToggle={() => toggle(stage)}
            now={now}
            onOpenFeature={onOpenFeature}
          />
        ))}
      </View>
    </View>
  );
}

function Stage({
  c,
  stage,
  features,
  width,
  open,
  onToggle,
  now,
  onOpenFeature,
}: {
  c: PageColors;
  stage: FeatureStatus;
  features: StageFeature[];
  width: `${number}%`;
  open: boolean;
  onToggle: () => void;
  now: number;
  onOpenFeature: (featureId: string) => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const head = useRef<ComponentRef<typeof Pressable>>(null);
  const chevron = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(
    head,
    { backgroundColor: hovered || focused ? c.panelRaised : "rgba(127,127,127,0)" },
    0.2
  );
  useTweenTo(chevron, { rotation: open ? 180 : 0 }, 0.3);
  const label = FEATURE_STATUS_LABELS[stage];

  return (
    <View
      style={{
        width,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        overflow: "hidden",
      }}
    >
      <Pressable
        ref={head}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${plural(features.length, "feature")}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onToggle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...hover}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: FEATURE_COLORS[stage].fill,
            borderWidth: 1,
            borderColor: c.hairline,
          }}
        />
        <Text style={{ ...webType.body, flex: 1, fontWeight: "700", color: c.text }}>{label}</Text>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 22, color: c.text }}>
          {features.length}
        </Text>
        <View ref={chevron}>
          <Ionicons name="chevron-down" size={18} color={c.text} />
        </View>
      </Pressable>
      {open ? (
        <StageList c={c} features={features} now={now} onOpenFeature={onOpenFeature} />
      ) : null}
    </View>
  );
}

/** An open stage's features, easing in under its row. */
function StageList({
  c,
  features,
  now,
  onOpenFeature,
}: {
  c: PageColors;
  features: StageFeature[];
  now: number;
  onOpenFeature: (featureId: string) => void;
}): JSX.Element {
  const list = useRef<ComponentRef<typeof View>>(null);
  useEnterFrom(list, { opacity: 0, y: -6 }, 0.3);
  return (
    <View ref={list} style={{ borderTopWidth: 1, borderTopColor: c.hairline, padding: 6 }}>
      {features.length === 0 ? (
        <Text style={{ ...webType.small, color: c.muted, padding: 10 }}>No features here.</Text>
      ) : (
        features.map((entry) => (
          <FeatureRow
            key={entry.feature._id}
            c={c}
            entry={entry}
            now={now}
            onOpen={() => onOpenFeature(entry.feature._id)}
          />
        ))
      )}
    </View>
  );
}

function FeatureRow({
  c,
  entry,
  now,
  onOpen,
}: {
  c: PageColors;
  entry: StageFeature;
  now: number;
  onOpen: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const wash = useRef<ComponentRef<typeof View>>(null);
  const arrow = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(wash, { opacity: active ? 1 : 0 }, 0.2);
  useTweenTo(arrow, { x: active ? 3 : 0 }, 0.22);

  const { feature, progress, group } = entry;
  const shipped = feature.status === "shipped";
  const late = !shipped && calendarDaysBetween(now, feature.deadline) < 0;
  const due = shipped ? "Shipped" : relativeDay(feature.deadline, now);
  const owners = group !== undefined ? ownersOf(group.tasks) : [];

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${feature.title}. ${shipped ? "Shipped" : `Due ${formatDeadline(feature.deadline, now)} (${due})`}${progress !== undefined ? `, ${progress.verified} of ${plural(progress.total, "task")} verified` : ""}`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <View
        ref={wash}
        style={[StyleSheet.absoluteFill, { opacity: 0, backgroundColor: c.panelRaised }]}
      />
      <Text
        numberOfLines={1}
        style={{ ...webType.body, flex: 1, minWidth: 0, fontWeight: "600", color: c.text }}
      >
        {feature.title}
      </Text>
      {owners.length > 0 ? <AvatarStack people={owners} size={26} countColor={c.text} /> : null}
      <Text
        numberOfLines={1}
        style={{
          ...webType.small,
          width: 96,
          textAlign: "right",
          fontWeight: late ? "700" : "400",
          color: late ? c.danger : c.muted,
        }}
      >
        {due.charAt(0).toUpperCase() + due.slice(1)}
      </Text>
      {progress !== undefined ? (
        <View style={{ width: 150, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              flex: 1,
              height: 5,
              borderRadius: 999,
              backgroundColor: c.panelHigh,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                width: `${progress.percent}%`,
                height: "100%",
                borderRadius: 999,
                backgroundColor: c.text,
              }}
            />
          </View>
          <Text style={{ ...webType.tiny, width: 34, textAlign: "right", color: c.muted }}>
            {progress.verified}/{progress.total}
          </Text>
        </View>
      ) : (
        <View style={{ width: 150 }} />
      )}
      <View ref={arrow}>
        <Ionicons name="arrow-forward" size={15} color={c.text} />
      </View>
    </Pressable>
  );
}
