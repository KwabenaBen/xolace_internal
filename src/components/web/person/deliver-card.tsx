import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, PAPER, usePageColors } from "@/components/ui/theme";
import { TASK_STATUS_LABELS } from "@/constants/labels";

import { KIND_ICONS } from "../my-tasks/my-tasks-data";
import { usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webFont, webType } from "../web-theme";

import { firstRows, type DeliverGroup } from "./person-data";
import { CardTitle } from "./person-parts";

/** Rows shown before "Show all". */
const FIRST_ROWS = 5;
/** Up to this many tasks, the strip's segments are pills with their counts. */
const ROOMY_TASKS = 8;
const DIM = colors.note;
const RAISED = "rgba(255,255,255,0.08)";

/**
 * "To deliver", after the Crextio pin's onboarding share and its dark checklist card: what they
 * have to deliver across their tasks (each task's acceptance criteria, still-open tasks first),
 * on the near-black card (a dark grey one on the black page) with two cards peeking out behind it. A bar shares the
 * criteria out by task (yellow once delivered); each criterion is ticked and struck through once
 * its task is verified. The first five show until "Show all".
 */
export function DeliverCard({ groups }: { groups: DeliverGroup[] }): JSX.Element {
  const c = usePageColors();
  // Near-black on the light page; a step up from the black page in dark mode, so it still reads.
  const dark = c.scheme === "dark";
  const card = dark ? c.panelRaised : colors.holoCard;
  const peek = dark ? c.panelHigh : colors.holoCard;
  const [all, setAll] = useState(false);
  const total = groups.reduce((sum, group) => sum + group.criteria.length, 0);
  const met = groups.reduce((sum, group) => sum + (group.met ? group.criteria.length : 0), 0);
  const shown = all ? groups : firstRows(groups, FIRST_ROWS);
  const roomy = groups.length <= ROOMY_TASKS;

  return (
    <View>
      <View
        aria-hidden
        style={[styles.peek, { marginHorizontal: 30, opacity: 0.35, backgroundColor: peek }]}
      />
      <View
        aria-hidden
        style={[styles.peek, { marginHorizontal: 16, opacity: 0.6, backgroundColor: peek }]}
      />
      <View
        style={{
          borderRadius: 24,
          borderWidth: 1,
          borderColor: dark ? c.hairline : colors.holoCard,
          backgroundColor: card,
          padding: 18,
          gap: 12,
        }}
      >
        <CardTitle
          title="To deliver"
          color={PAPER}
          mutedColor={DIM}
          action={
            // A label on plain text isn't read; as an image it is.
            <View role="img" aria-label={`${met} of ${total} delivered`}>
              <Text
                style={{
                  fontFamily: webFont,
                  fontSize: 30,
                  lineHeight: 34,
                  fontWeight: "300",
                  letterSpacing: -1,
                  color: PAPER,
                }}
              >
                {met}/{total}
              </Text>
            </View>
          }
        />
        {/* With many tasks the segments go thin and lose their counts, so the strip still fits. */}
        <View aria-hidden style={{ flexDirection: "row", gap: roomy ? 4 : 2, overflow: "hidden" }}>
          {groups.map((group) => (
            <View
              key={group.task._id}
              style={{
                flex: group.criteria.length,
                minWidth: roomy ? 26 : 0,
                height: roomy ? 26 : 10,
                borderRadius: 999,
                justifyContent: "center",
                paddingHorizontal: roomy ? 10 : 0,
                backgroundColor: group.met ? colors.yellow : RAISED,
              }}
            >
              {roomy ? (
                <Text
                  style={{
                    ...webType.tiny,
                    fontSize: 11,
                    fontWeight: "700",
                    color: group.met ? colors.ink : "#cfcac2",
                  }}
                >
                  {group.criteria.length}
                </Text>
              ) : null}
            </View>
          ))}
        </View>

        {shown.map((group) => (
          <View key={group.task._id} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
              <Ionicons name={KIND_ICONS[group.task.kind]} size={13} color={DIM} />
              <Text
                numberOfLines={1}
                style={{
                  ...webType.tiny,
                  fontSize: 11,
                  fontWeight: "600",
                  letterSpacing: 0.6,
                  textTransform: "uppercase",
                  color: DIM,
                  flexShrink: 1,
                }}
              >
                {group.task.title}
              </Text>
            </View>
            <View role="list" aria-label={`${group.task.title}: what it must deliver`}>
              {group.criteria.map((criterion, index) => (
                <Criterion
                  key={index}
                  number={index + 1}
                  text={criterion}
                  met={group.met}
                  status={TASK_STATUS_LABELS[group.task.status]}
                />
              ))}
            </View>
          </View>
        ))}

        {total > FIRST_ROWS ? (
          <ShowAll all={all} total={total} onPress={() => setAll((open) => !open)} />
        ) : null}
      </View>
    </View>
  );
}

function Criterion({
  number,
  text,
  met,
  status,
}: {
  number: number;
  text: string;
  met: boolean;
  status: string;
}): JSX.Element {
  return (
    <View
      role="listitem"
      aria-label={`${text}. ${met ? "Delivered" : "Not yet"}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 999,
          backgroundColor: RAISED,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontFamily: fonts.extraBold, fontSize: 12, color: "#cfcac2" }}>
          {number}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            ...webType.small,
            fontWeight: "500",
            color: met ? DIM : PAPER,
            textDecorationLine: met ? "line-through" : "none",
          }}
        >
          {text}
        </Text>
        <Text style={{ ...webType.tiny, fontSize: 11, color: DIM }}>
          {met ? "Verified" : status}
        </Text>
      </View>
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 999,
          backgroundColor: met ? colors.yellow : "#3a3a3a",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {met ? <Ionicons name="checkmark" size={13} color={colors.ink} /> : null}
      </View>
    </View>
  );
}

/** "Show all 9" / "Show fewer": a wash fades in on hover. */
function ShowAll({
  all,
  total,
  onPress,
}: {
  all: boolean;
  total: number;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(button);
  const [rest] = useState(RAISED);
  useTweenTo(button, { backgroundColor: hovered ? "rgba(255,255,255,0.16)" : RAISED }, 0.2);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      aria-expanded={all}
      onPress={onPress}
      {...press}
      {...hover}
      style={{ borderRadius: 12, paddingVertical: 9, alignItems: "center", backgroundColor: rest }}
    >
      <Text style={{ ...webType.tiny, fontWeight: "600", color: PAPER }}>
        {all ? "Show fewer" : `Show all ${total}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  peek: {
    height: 7,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
});
