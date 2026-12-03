import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

import type { UserSummary } from "@convex/lib/views";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { useTweenTo } from "../motion";
import { SlidingTabs } from "../page";
import { useHover } from "../use-hover";
import { pressOnEnter, sticky, webType } from "../web-theme";

import { weekSpan, weekTitle } from "./person-logs-data";

export const SIDE_WIDTH = 300;
/** The chosen row's wash and check (the Tasktally pin's purple, as Cadence's violet). */
const CHOSEN = "rgba(124,110,255,0.16)";
const CLEAR = "rgba(127,127,127,0)";

type Side = "people" | "weeks";

/**
 * The left card of a person's logs, after the Tasktally pin's member column: "Daily logs", a
 * People | Weeks switch, then either the team (each with a checkbox, avatar, name, and how many
 * of this week's weekdays so far they've logged, red once they've missed one; the person shown is
 * ticked; a click (or Enter) opens theirs) or the weeks shown (how many of each one's weekdays
 * were logged; a click jumps to it). It stays in view as the page scrolls, and scrolls inside when
 * it's taller than the window. A labelled landmark, so its title isn't a heading before the page's.
 */
export function LogsSide({
  people,
  shownId,
  weeks,
  today,
  onPerson,
  onWeek,
}: {
  people: { user: UserSummary; logged: number; due: number; missed: number }[];
  shownId: string;
  weeks: { monday: string; logged: number; due: number }[];
  today: string;
  onPerson: (userId: string) => void;
  onWeek: (monday: string) => void;
}): JSX.Element {
  const c = usePageColors();
  const { height } = useWindowDimensions();
  const [side, setSide] = useState<Side>("people");
  const due = people.reduce((most, person) => Math.max(most, person.due), 0);

  return (
    <View
      role="complementary"
      aria-label="Daily logs"
      style={{
        width: SIDE_WIDTH,
        maxHeight: height - 32,
        alignSelf: "flex-start",
        ...sticky(16),
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 14,
        gap: 12,
      }}
    >
      <Text
        style={{
          fontFamily: fonts.bold,
          fontSize: 18,
          letterSpacing: -0.3,
          color: c.text,
          paddingHorizontal: 4,
          paddingTop: 2,
        }}
      >
        Daily logs
      </Text>
      <SlidingTabs<Side>
        label="Show"
        value={side}
        onChange={setSide}
        stretch
        tabs={[
          { value: "people", label: "People" },
          { value: "weeks", label: "Weeks" },
        ]}
      />
      <ScrollView style={{ flexShrink: 1 }}>
        {side === "people" ? (
          <View>
            <ListHead c={c} left={`People ${people.length}`} right="This week" />
            <View role="list">
              {people.map((person) => (
                <View key={person.user._id} role="listitem">
                  <PersonRow
                    c={c}
                    user={person.user}
                    logged={person.logged}
                    due={person.due}
                    missed={person.missed}
                    shown={person.user._id === shownId}
                    onPress={() => onPerson(person.user._id)}
                  />
                </View>
              ))}
            </View>
            <Foot c={c}>
              Logs this week, of the <Text style={{ fontWeight: "700", color: c.text }}>{due}</Text>{" "}
              {due === 1 ? "weekday" : "weekdays"} so far
            </Foot>
          </View>
        ) : (
          <View>
            <ListHead c={c} left="Weeks" right="Logged" />
            <View role="list">
              {weeks.map((week) => (
                <View key={week.monday} role="listitem">
                  <WeekRow
                    c={c}
                    title={weekTitle(week.monday, today)}
                    span={weekSpan(week.monday)}
                    logged={week.logged}
                    due={week.due}
                    onPress={() => onWeek(week.monday)}
                  />
                </View>
              ))}
            </View>
            <Foot c={c}>Jumps to that week</Foot>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ListHead({ c, left, right }: { c: PageColors; left: string; right: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 6,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: c.hairline,
        marginBottom: 4,
      }}
    >
      <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>{left}</Text>
      <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>{right}</Text>
    </View>
  );
}

function Foot({ c, children }: { c: PageColors; children: React.ReactNode }) {
  return (
    <Text
      style={{
        ...webType.tiny,
        fontWeight: "500",
        color: c.muted,
        paddingHorizontal: 6,
        paddingTop: 12,
      }}
    >
      {children}
    </Text>
  );
}

/** A teammate: a wash on hover or focus; the one shown is ticked and washed in violet. */
function PersonRow({
  c,
  user,
  logged,
  due,
  missed,
  shown,
  onPress,
}: {
  c: PageColors;
  user: UserSummary;
  logged: number;
  due: number;
  missed: number;
  shown: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const fill = shown ? CHOSEN : hovered || focused ? c.panelRaised : CLEAR;
  const [rest] = useState(fill);
  useTweenTo(row, { backgroundColor: fill }, 0.2);
  // Red once a weekday this week has gone unlogged (not for today, still open).
  const none = missed > 0;
  return (
    <Pressable
      ref={row}
      accessibilityRole="link"
      accessibilityLabel={`${user.name}: ${logged} of ${due} logged this week${shown ? ", shown" : ". Shows their logs"}`}
      aria-current={shown ? "page" : undefined}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 6,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: rest,
      }}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 5,
          borderWidth: 1.5,
          borderColor: shown ? colors.violet : c.hairline,
          backgroundColor: shown ? colors.violet : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {shown ? <Ionicons name="checkmark" size={11} color={colors.white} /> : null}
      </View>
      <Avatar size={26} fill={pastelFor(user._id)} name={user.name} dim={!user.isActive} />
      <Text numberOfLines={1} style={{ ...webType.body, flex: 1, minWidth: 0, color: c.text }}>
        {user.name}
      </Text>
      <Text
        style={{
          ...webType.tiny,
          fontWeight: "500",
          color: none ? c.danger : c.muted,
          fontVariant: ["tabular-nums"],
        }}
      >
        {logged}/{due}
      </Text>
    </Pressable>
  );
}

/** A week: its name and dates, a bar of how much of it was logged; it jumps to that week. */
function WeekRow({
  c,
  title,
  span,
  logged,
  due,
  onPress,
}: {
  c: PageColors;
  title: string;
  span: string;
  logged: number;
  due: number;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(row, { backgroundColor: hovered || focused ? c.panelRaised : CLEAR }, 0.2);
  const share = due === 0 ? 0 : logged / due;
  return (
    <Pressable
      ref={row}
      accessibilityRole="button"
      accessibilityLabel={`${title}${title === span ? "" : `, ${span}`}: ${logged} of ${due} weekdays logged. Jumps to it`}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        paddingHorizontal: 6,
        paddingVertical: 9,
        borderRadius: 10,
        backgroundColor: CLEAR,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...webType.body, color: c.text }}>
          {title}
        </Text>
        {title === span ? null : <Text style={{ ...webType.tiny, color: c.muted }}>{span}</Text>}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 70,
            height: 5,
            borderRadius: 4,
            backgroundColor: c.panelHigh,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: `${Math.round(share * 100)}%`,
              height: "100%",
              borderRadius: 4,
              backgroundColor: colors.green,
            }}
          />
        </View>
        <Text
          style={{
            ...webType.tiny,
            fontWeight: "500",
            color: c.muted,
            fontVariant: ["tabular-nums"],
          }}
        >
          {logged}/{due}
        </Text>
      </View>
    </Pressable>
  );
}
