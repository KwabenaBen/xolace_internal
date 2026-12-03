import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import type { TaskView } from "@convex/lib/views";

import { timeAgo } from "@/components/activity/describe";
import { colors, fonts, usePageColors } from "@/components/ui/theme";

import { LiquidButton } from "../liquid-button";
import { useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

/**
 * "My proposals" on the website's My Tasks, after the Filko reference's Scheduled column: the
 * tasks you've proposed, grouped into those waiting for an admin and those declined, each a small
 * card with its feature, when you proposed it (or why it was declined) and a tag. Each opens the
 * proposal.
 */
export function MyProposals({
  proposals,
  featureTitle,
  now,
  onOpenTask,
}: {
  proposals: TaskView[];
  featureTitle: Map<string, string>;
  now: number;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const groups = [
    { title: "Waiting for an admin", tasks: proposals.filter((t) => t.status === "proposed") },
    { title: "Declined", tasks: proposals.filter((t) => t.status === "declined") },
  ].filter((group) => group.tasks.length > 0);

  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 18,
        gap: 4,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 20, letterSpacing: -0.4, color: c.text }}
        >
          My proposals
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>{proposals.length}</Text>
      </View>
      {groups.map((group) => (
        <View key={group.title} style={{ gap: 10 }}>
          <Text style={{ ...webType.small, color: c.muted, marginTop: 10 }}>{group.title}</Text>
          {group.tasks.map((task) => (
            <ProposalCard
              key={task._id}
              task={task}
              featureTitle={featureTitle.get(task.featureId)}
              now={now}
              onOpen={() => onOpenTask(task._id)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

function ProposalCard({
  task,
  featureTitle,
  now,
  onOpen,
}: {
  task: TaskView;
  featureTitle: string | undefined;
  now: number;
  onOpen: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(card, { x: hovered || focused ? 4 : 0 }, 0.25);
  const declined = task.status === "declined";
  const reason = task.declineReason?.trim();
  const foot = declined
    ? reason !== undefined && reason !== ""
      ? `“${reason}”`
      : "Declined by an admin"
    : `Proposed ${timeAgo(task._creationTime, now)}`;

  return (
    <Pressable
      ref={card}
      accessibilityRole="link"
      accessibilityLabel={`${task.title}${featureTitle !== undefined ? `, ${featureTitle}` : ""}. ${declined ? `Declined. ${foot}` : `Waiting for an admin. ${foot}`}`}
      onPress={onOpen}
      {...pressOnEnter(onOpen)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.scheme === "light" ? colors.cream : c.panelRaised,
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 10,
      }}
    >
      <View style={{ gap: 2 }}>
        <Text numberOfLines={2} style={{ ...webType.body, fontWeight: "600", color: c.text }}>
          {task.title}
        </Text>
        {featureTitle !== undefined ? (
          <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted }}>
            {featureTitle}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted, flexShrink: 1 }}>
          {foot}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: c.hairline,
            backgroundColor: c.page,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: declined ? colors.red : colors.lavender,
            }}
          />
          <Text style={{ ...webType.tiny, fontWeight: "600", color: c.text }}>
            {declined ? "Declined" : "Waiting"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * For members: a yellow card inviting a proposal, after the Filko reference's upgrade card. The
 * whole card opens the task form; its liquid button pulls apart on hover.
 */
export function IdeaCard({ onPropose }: { onPropose: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(card, active, {
    y: -4,
    shadow: { rest: `0px 0px 0px ${colors.ink}`, lifted: `5px 6px 0px ${colors.ink}` },
  });
  return (
    <Pressable
      ref={card}
      accessibilityRole="button"
      accessibilityLabel="Got an idea for the team? Propose a task"
      onPress={onPropose}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: colors.ink,
        backgroundColor: colors.yellow,
        padding: 20,
        gap: 14,
      }}
    >
      <Ionicons name="bulb-outline" size={30} color={colors.ink} />
      <Text
        style={{
          fontFamily: fonts.extraBold,
          fontSize: 24,
          lineHeight: 28,
          letterSpacing: -0.5,
          color: colors.ink,
        }}
      >
        Got an idea for the team?
      </Text>
      <View style={{ alignSelf: "flex-start" }}>
        <LiquidButton
          label="Propose a task"
          fill={colors.ink}
          ink={colors.white}
          active={active}
          size={36}
        />
      </View>
    </Pressable>
  );
}
