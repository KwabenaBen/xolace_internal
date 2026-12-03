import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentProps, type ComponentRef, type JSX } from "react";
import { Pressable, Text, View } from "react-native";

import type { DayPerson } from "@/components/logs/log-days";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, type PageColors } from "@/components/ui/theme";

import { clockTime } from "../activity/activity-data";
import { useHoverLift, usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

import { WebLogContent } from "./log-parts";

type IconName = ComponentProps<typeof Ionicons>["name"];

const CLEAR = "rgba(127,127,127,0)";
const MISSED_FILL = "rgba(247,26,33,0.12)";

/** "edited once", "edited twice", "edited 4 times"; nothing when it never was. */
function editedWords(edits: number | undefined): string | null {
  if (edits === undefined || edits <= 0) return null;
  return edits === 1 ? "edited once" : edits === 2 ? "edited twice" : `edited ${edits} times`;
}

/**
 * Your log for today, at the head of the feed (in place of the Tasktally pin's top item): your
 * avatar, the day, whether it's written (and when it locks), then either a box like a message
 * field ("What did you get done today?", with what a log holds) that opens the log form, or your
 * log with Edit. At the weekend it's an optional line.
 */
export function YourDayCard({
  c,
  you,
  dayWords,
  weekend,
  log,
  onWrite,
  onOpenTask,
}: {
  c: PageColors;
  you: { _id: string; name: string };
  /** "Thursday 3 Dec". */
  dayWords: string;
  weekend: boolean;
  log: DayPerson["log"];
  onWrite: () => void;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const status = log ? "Logged" : weekend ? "Optional" : "Not yet";
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 16,
      }}
    >
      <Avatar size={40} fill={pastelFor(you._id)} name={you.name} />
      <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Text
            accessibilityRole="header"
            aria-level={2}
            style={{ ...webType.body, fontSize: 15, fontWeight: "600", color: c.text }}
          >
            Your log for {dayWords}
          </Text>
          <View
            style={{
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 3,
              borderWidth: 1.5,
              borderColor: log ? colors.green : colors.lavender,
              backgroundColor: log ? colors.green : "transparent",
            }}
          >
            <Text
              style={{
                ...webType.tiny,
                fontSize: 11,
                fontWeight: "600",
                color: log ? colors.ink : c.text,
              }}
            >
              {status}
            </Text>
          </View>
          <Text style={{ ...webType.tiny, color: c.muted, marginLeft: "auto" }}>
            {log ? "You can change it until midnight (GMT)" : "Locks at midnight (GMT)"}
          </Text>
        </View>
        {log ? (
          <View style={{ gap: 10 }}>
            <LogCard c={c} log={log} query="" onOpenTask={onOpenTask} />
            <SmallButton c={c} icon="create-outline" label="Edit your log" onPress={onWrite} />
          </View>
        ) : (
          <ComposeBox c={c} weekend={weekend} onPress={onWrite} />
        )}
      </View>
    </View>
  );
}

/**
 * A box like a message field: a click (or Enter / Space) opens the log form. Its edge darkens and
 * it lifts a little on hover or focus.
 */
function ComposeBox({
  c,
  weekend,
  onPress,
}: {
  c: PageColors;
  weekend: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const box = useRef<ComponentRef<typeof Pressable>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(box, { borderColor: active ? c.text : c.hairline }, 0.2);
  useHoverLift(box, active, {
    y: -1,
    shadow: { rest: "0 0 0 rgba(0,0,0,0)", lifted: "0 6px 18px rgba(0,0,0,0.1)" },
  });
  const press = usePressScale(box);
  return (
    <Pressable
      ref={box}
      accessibilityRole="button"
      accessibilityLabel={weekend ? "Add a weekend line" : "Write today's log"}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: c.page,
        paddingHorizontal: 14,
        paddingVertical: 12,
        cursor: "text",
      }}
    >
      <Ionicons name="create-outline" size={16} color={c.muted} />
      <Text style={{ ...webType.body, flex: 1, color: c.muted }}>
        {weekend ? "Anything worth noting this weekend?" : "What did you get done today?"}
      </Text>
      {weekend ? null : (
        <View style={{ flexDirection: "row", gap: 6 }}>
          {["Did", "Next", "Blocked by", "Tasks"].map((part) => (
            <View
              key={part}
              style={{
                borderRadius: 7,
                borderWidth: 1,
                borderColor: c.hairline,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Text style={{ ...webType.tiny, fontWeight: "500", color: c.muted }}>{part}</Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

/** A log on its card in the feed (edge darkens on hover). */
function LogCard({
  c,
  log,
  query,
  onOpenTask,
}: {
  c: PageColors;
  log: NonNullable<DayPerson["log"]>;
  query: string;
  onOpenTask: (taskId: string) => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const card = useRef<ComponentRef<typeof Pressable>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(card, { borderColor: hovered ? c.muted : c.hairline }, 0.2);
  return (
    // A Pressable only for its hover; the task pills inside are the links.
    <Pressable
      ref={card}
      accessible={false}
      focusable={false}
      tabIndex={-1}
      {...hover}
      style={{
        maxWidth: 680,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: c.panel,
        paddingHorizontal: 16,
        paddingVertical: 14,
        cursor: "auto",
      }}
    >
      <WebLogContent log={log} ink={c.text} muted={c.muted} query={query} onOpenTask={onOpenTask} />
    </Pressable>
  );
}

/**
 * One day in the feed (after the pin's "Today" / "Yesterday" groups): each log as an item (avatar,
 * "Abena Owusu logged", the time and edits, the log's card), then who hasn't logged yet (today)
 * and who missed it, each gathered on one line with their names as chips that open their logs.
 */
export function FeedDayGroup({
  c,
  title,
  date,
  logs,
  open,
  missed,
  youId,
  query,
  single = false,
  onOpenTask,
  onOpenPerson,
}: {
  c: PageColors;
  title: string;
  /** "Thu 3 Dec" beside "Today"; empty when the title is the date. */
  date: string;
  logs: DayPerson[];
  open: DayPerson[];
  missed: DayPerson[];
  youId: string;
  query: string;
  /** One person's logs: say their name (no chips of one). */
  single?: boolean;
  onOpenTask: (taskId: string) => void;
  onOpenPerson: (userId: string) => void;
}): JSX.Element {
  const name = (person: DayPerson) => (person.user._id === youId ? "You" : person.user.name);
  const first = (person: DayPerson) =>
    person.user._id === youId ? "you" : person.user.name.trim().split(/\s+/)[0] || person.user.name;
  const count = (n: number) => (n === 1 ? "1 person" : `${n} people`);
  return (
    <View style={{ paddingTop: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, paddingBottom: 4 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ ...webType.body, fontSize: 15, fontWeight: "700", color: c.text }}
        >
          {title}
        </Text>
        {date !== "" ? <Text style={{ ...webType.tiny, color: c.muted }}>{date}</Text> : null}
      </View>
      <View role="list">
        {logs.map((person) => {
          const log = person.log;
          if (log === null) return null;
          const edited = editedWords(log.edits);
          return (
            <Item
              key={person.user._id}
              icon={<Avatar size={32} fill={pastelFor(person.user._id)} name={person.user.name} />}
            >
              <Text style={{ ...webType.body, lineHeight: 22, color: c.text }}>
                <Text style={{ fontWeight: "600" }}>{name(person)}</Text>{" "}
                {log.isWeekend ? "left a weekend note" : "logged"}
              </Text>
              <Text
                style={{ ...webType.tiny, fontWeight: "500", color: c.muted, marginBottom: 10 }}
              >
                {clockTime(log._creationTime)}
                {edited !== null ? ` · ${edited}` : ""}
              </Text>
              <LogCard c={c} log={log} query={query} onOpenTask={onOpenTask} />
            </Item>
          );
        })}
        {open.length > 0 ? (
          <Item icon={<Glyph c={c} icon="hourglass-outline" dashed />}>
            <Text style={{ ...webType.body, lineHeight: 22, color: c.text }}>
              {single
                ? open[0].user._id === youId
                  ? "You haven't"
                  : `${open[0].user.name} hasn't`
                : `${count(open.length)} ${open.length === 1 ? "hasn't" : "haven't"}`}{" "}
              logged yet
              <Text style={{ ...webType.tiny, color: c.muted }}> · open until midnight (GMT)</Text>
            </Text>
            {single ? null : (
              <Chips c={c} people={open} youId={youId} onOpenPerson={onOpenPerson} />
            )}
          </Item>
        ) : null}
        {missed.length > 0 ? (
          <Item icon={<Glyph c={c} icon="close" tone={c.danger} fill={MISSED_FILL} />}>
            <Text style={{ ...webType.body, lineHeight: 22, color: c.text }}>
              <Text style={{ fontWeight: "600" }}>Cadence</Text> recorded no log from{" "}
              {single ? first(missed[0]) : count(missed.length)}
            </Text>
            {single ? null : (
              <Chips c={c} people={missed} youId={youId} missed onOpenPerson={onOpenPerson} />
            )}
          </Item>
        ) : null}
      </View>
    </View>
  );
}

function Item({ icon, children }: { icon: JSX.Element; children: React.ReactNode }) {
  return (
    <View role="listitem" style={{ flexDirection: "row", gap: 12, paddingVertical: 10 }}>
      <View style={{ width: 32 }}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

/** Names as chips (avatar + first name); each opens that person's logs. */
function Chips({
  c,
  people,
  youId,
  missed = false,
  onOpenPerson,
}: {
  c: PageColors;
  people: DayPerson[];
  youId: string;
  missed?: boolean;
  onOpenPerson: (userId: string) => void;
}): JSX.Element {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
      {people.map((person) => (
        <Chip
          key={person.user._id}
          c={c}
          person={person}
          isYou={person.user._id === youId}
          missed={missed}
          onPress={() => onOpenPerson(person.user._id)}
        />
      ))}
    </View>
  );
}

function Chip({
  c,
  person,
  isYou,
  missed,
  onPress,
}: {
  c: PageColors;
  person: DayPerson;
  isYou: boolean;
  missed: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const chip = useRef<ComponentRef<typeof Pressable>>(null);
  const edge = missed ? "rgba(247,26,33,0)" : c.hairline;
  const [rest] = useState(edge);
  useTweenTo(chip, { borderColor: hovered || focused ? c.text : edge }, 0.2);
  const first = person.user.name.trim().split(/\s+/)[0] || person.user.name;
  return (
    <Pressable
      ref={chip}
      accessibilityRole="link"
      accessibilityLabel={isYou ? "Open your logs" : `Open ${person.user.name}'s logs`}
      onPress={onPress}
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: missed ? MISSED_FILL : c.page,
        paddingLeft: 3,
        paddingRight: 10,
        paddingVertical: 3,
      }}
    >
      <Avatar size={20} fill={pastelFor(person.user._id)} name={person.user.name} />
      <Text style={{ ...webType.tiny, fontWeight: "500", color: missed ? c.danger : c.text }}>
        {isYou ? "You" : first}
      </Text>
    </Pressable>
  );
}

/** A round icon in place of an avatar: a dashed hourglass (not yet) or Cadence's red ✕ (missed). */
function Glyph({
  c,
  icon,
  tone,
  fill,
  dashed = false,
}: {
  c: PageColors;
  icon: IconName;
  tone?: string;
  fill?: string;
  dashed?: boolean;
}): JSX.Element {
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: fill ?? "transparent",
        borderWidth: dashed ? 1.5 : 0,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: c.muted,
      }}
    >
      <Ionicons name={icon} size={15} color={tone ?? c.muted} />
    </View>
  );
}

/** A small outlined button (Edit your log): its edge darkens on hover or focus, it sinks pressed. */
function SmallButton({
  c,
  icon,
  label,
  onPress,
}: {
  c: PageColors;
  icon: IconName;
  label: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const press = usePressScale(button);
  const [rest] = useState(c.hairline);
  useTweenTo(button, { borderColor: hovered || focused ? c.text : c.hairline }, 0.2);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: CLEAR,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <Ionicons name={icon} size={15} color={c.text} />
      <Text style={{ ...webType.small, fontWeight: "600", color: c.text }}>{label}</Text>
    </Pressable>
  );
}
