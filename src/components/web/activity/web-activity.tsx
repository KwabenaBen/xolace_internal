import { Ionicons } from "@expo/vector-icons";
import { usePaginatedQuery, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

import { useActivitySince } from "@/components/activity/use-activity-seen";
import { spokenDay, useToday } from "@/components/logs/log-days";
import { ruleValue } from "@/components/team-rules/rules";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { useEnterFrom, useHoverLift, usePulse, useTweenTo } from "../motion";
import { SlidingTabs, WEB_PAGE_MAX_WIDTH } from "../page";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import {
  addLoads,
  buttonsFor,
  byDay,
  EMPTY_WORDS,
  groupEntries,
  isNewSince,
  KIND_TABS,
  loadsOf,
  newestOf,
  sinceWords,
  waitingOnYou,
  type Entry,
  type KindTab,
} from "./activity-data";
import { firstName, PeopleChips, PeopleColumn, type Scope } from "./people-column";
import { DayBlock, SinceLine, TimelineEntry } from "./timeline";

const PAGE = 30;
/** From this window width the people column sits beside the feed; narrower, a row of chips. */
const SIDE_BY_SIDE = 1180;
const PAGE_PADDING = 36;
/** Scrolled further than this, you're reading: new changes wait behind a pill. */
const READING_FROM = 160;

/**
 * The team's activity on the website layout (a wide browser window), from the two references the
 * team picked: the Tasktally pin's member column, feed tabs, "#channel" tags, attachment cards and
 * Accept / Reject, and the Activity Log pin's timeline (the time on the left, coloured markers on
 * a line, nested steps in edged boxes). Plus what the team asked for: a line where you left off
 * (and a count in the sidebar), a "2 new" pill rather than the page jumping while you read,
 * "About me", and when each person last changed something rather than a count. The phone keeps
 * its own page (activity.tsx).
 */
export function WebActivity(): JSX.Element {
  const user = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const { now, today } = useToday();
  const { width } = useWindowDimensions();
  const wide = width >= SIDE_BY_SIDE;
  const since = useActivitySince();
  const people = useQuery(api.users.list);
  const latest = useQuery(api.activity.lastActive);
  const board = useQuery(api.tasks.board, {});
  const reviews = useQuery(api.reviews.waiting);
  const requests = useQuery(api.extensions.pending);
  const proposals = useQuery(api.tasks.proposals);
  const rules = useQuery(api.settings.list);
  const [actorId, setActorId] = useState<Id<"users"> | undefined>(undefined);
  const [kind, setKind] = useState<KindTab>("all");
  const [scope, setScope] = useState<Scope>("all");
  const { results, status, loadMore } = usePaginatedQuery(
    api.activity.feed,
    {
      ...(actorId !== undefined ? { actorId } : {}),
      ...(kind !== "all" ? { kind } : {}),
      ...(scope === "me" ? { aboutMe: true } : {}),
    },
    { initialNumItems: PAGE }
  );
  // Which feed this is (the tab, the person, About me): switching isn't changes arriving.
  const feedKey = `${actorId ?? ""}|${kind}|${scope}`;
  const firstLoaded = status !== "LoadingFirstPage";
  const newestLoaded = results[0]?.timestamp ?? 0;
  // The newest change when the page first loaded. Every time here is the server's, never this
  // computer's clock, so a clock running fast or slow can't make old changes look new.
  // Anything newer arrived while the page was open: it slides in and flashes.
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  if (openedAt === null && firstLoaded) setOpenedAt(newestLoaded);
  // While you read further down: the newest change in this feed when you left the top. Newer
  // ones wait behind the pill (not added above you, which would move what you're reading).
  const [held, setHeld] = useState<{ key: string; at: number } | null>(null);
  if (held !== null && held.key !== feedKey && firstLoaded) {
    setHeld({ key: feedKey, at: newestLoaded });
  }
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (y > READING_FROM && held === null && firstLoaded) {
      setHeld({ key: feedKey, at: newestLoaded });
    } else if (y <= READING_FROM && held !== null) setHeld(null);
  };
  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const openFeature = (featureId: string) =>
    router.push({ pathname: "/features/[featureId]", params: { featureId } });

  // Everything around the feed loaded first, so nothing pops in beside what you're reading.
  const loaded =
    since !== undefined &&
    people !== undefined &&
    latest !== undefined &&
    board !== undefined &&
    reviews !== undefined &&
    requests !== undefined &&
    proposals !== undefined &&
    rules !== undefined;
  const active = (people ?? []).filter((person) => person.isActive);
  const loads = loadsOf(board ?? []);
  const lastActive = new Map((latest ?? []).map((entry) => [entry.userId as string, entry.at]));
  const featureOf = new Map(
    (board ?? []).flatMap((group) =>
      group.tasks.map((task) => [task._id as string, group.feature.title] as const)
    )
  );
  const lateWindow = ruleValue(rules, "extensionLateWindowHours");
  const waiting = loaded
    ? waitingOnYou(
        reviews,
        requests,
        user.role === "admin" ? proposals : null,
        typeof lateWindow === "number" ? lateWindow : 24
      )
    : new Map();
  const holding = held !== null && held.key === feedKey;
  const shown = holding ? results.filter((item) => item.timestamp <= held.at) : results;
  const pending = results.length - shown.length;
  const isNew = (item: (typeof results)[number]) => isNewSince(item, since ?? null, user._id);
  // The newest change that asked gets the button, even while it waits behind the pill.
  const buttons = buttonsFor(results, waiting);
  const entries = groupEntries(shown, isNew);
  const days = byDay(entries, now);
  // Counted in changes, like the sidebar (a group never mixes new and seen ones).
  const newCount = shown.filter(isNew).length;
  const newKeys = new Set(entries.filter((entry) => isNew(newestOf(entry))).map((e) => e.key));
  // The line goes under the last new entry, when something you'd seen comes after it.
  const lastNew = entries.filter((entry) => newKeys.has(entry.key)).at(-1);
  const lineAfter =
    lastNew !== undefined && entries.at(-1) !== lastNew && since !== null && since !== undefined
      ? lastNew.key
      : null;
  const chosen = active.find((person) => person._id === actorId);

  const shared = {
    c,
    people: active,
    loads,
    total: addLoads(loads.values()),
    lastActive,
    now,
    meId: user._id,
    actorId,
    onActor: (id: string | undefined) => setActorId(id as Id<"users"> | undefined),
    scope,
    onScope: setScope,
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={{
          paddingHorizontal: PAGE_PADDING,
          paddingTop: 22,
          paddingBottom: 56,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 22 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 20,
            }}
          >
            <View style={{ gap: 4, flexShrink: 1 }}>
              <Text style={{ ...webType.small, color: c.muted }}>{spokenDay(today)}</Text>
              <Text
                accessibilityRole="header"
                aria-level={1}
                style={{ ...webType.title, color: c.text }}
              >
                Activity
              </Text>
              <Text style={{ ...webType.small, color: c.muted }}>
                Every change, who made it and when. Newest first.
              </Text>
            </View>
            <LiveBadge c={c} />
          </View>

          {!loaded ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
          ) : (
            <>
              {!wide ? <PeopleChips {...shared} /> : null}
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 20 }}>
                {wide ? <PeopleColumn {...shared} /> : null}
                <View
                  role="region"
                  aria-label="The team's changes"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: c.hairline,
                    backgroundColor: c.panel,
                  }}
                >
                  <View
                    style={{
                      borderBottomWidth: 1,
                      borderBottomColor: c.hairline,
                      paddingHorizontal: 12,
                    }}
                  >
                    <SlidingTabs<KindTab>
                      variant="underline"
                      label="Kinds of change"
                      value={kind}
                      onChange={setKind}
                      tabs={KIND_TABS}
                    />
                  </View>
                  <View style={{ paddingHorizontal: wide ? 22 : 16, paddingBottom: 6 }}>
                    {status === "LoadingFirstPage" ? (
                      <ActivityIndicator color={c.text} style={{ paddingVertical: 60 }} />
                    ) : entries.length === 0 ? (
                      <Empty
                        c={c}
                        words={`${EMPTY_WORDS[kind]}${scope === "me" ? " about you" : ""} from ${
                          chosen === undefined ? "the team" : firstName(chosen.name)
                        } yet.`}
                      />
                    ) : (
                      days.map((day) => (
                        <DayBlock key={day.key} c={c} label={day.label} date={day.date}>
                          {day.entries.map((entry, i) => (
                            <View key={entry.key}>
                              <TimelineEntry
                                c={c}
                                entry={entry}
                                now={now}
                                wide={wide}
                                first={i === 0}
                                last={i === day.entries.length - 1}
                                isNew={newKeys.has(entry.key)}
                                fresh={isFresh(entry, openedAt, user._id)}
                                index={entries.indexOf(entry)}
                                featureOf={featureOf}
                                button={buttonOf(entry, buttons)}
                                onOpenTask={openTask}
                                onOpenFeature={openFeature}
                              />
                              {entry.key === lineAfter && since !== null && since !== undefined ? (
                                <SinceLine
                                  count={newCount}
                                  since={sinceWords(since, now)}
                                  wide={wide}
                                />
                              ) : null}
                            </View>
                          ))}
                        </DayBlock>
                      ))
                    )}
                  </View>
                  <View style={{ alignItems: "center", paddingTop: 8, paddingBottom: 24 }}>
                    {status === "CanLoadMore" ? (
                      <OlderButton c={c} onPress={() => loadMore(PAGE)} />
                    ) : status === "LoadingMore" ? (
                      <ActivityIndicator color={c.text} />
                    ) : status === "Exhausted" && entries.length > 0 ? (
                      <Text style={{ ...webType.small, color: c.muted }}>
                        That&apos;s everything.
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
      {pending > 0 ? (
        <View style={styles.pillLayer}>
          <NewPill
            c={c}
            count={pending}
            onPress={() => scroll.current?.scrollTo({ y: 0, animated: true })}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Arrived while the page was open, from someone else. */
function isFresh(entry: Entry, openedAt: number | null, meId: string): boolean {
  const newest = newestOf(entry);
  return openedAt !== null && newest.timestamp > openedAt && newest.actor?._id !== meId;
}

function buttonOf(entry: Entry, buttons: ReturnType<typeof buttonsFor>) {
  const items = entry.type === "one" ? [entry.item] : entry.items;
  for (const item of items) {
    const button = buttons.get(item._id);
    if (button !== undefined) return button;
  }
  return undefined;
}

/** "Live": new changes appear here as they happen (Convex keeps the feed current). */
function LiveBadge({ c }: { c: PageColors }): JSX.Element {
  const ring = useRef<ComponentRef<typeof View>>(null);
  usePulse(ring);
  return (
    <View
      accessibilityLabel="Live: new changes appear as they happen"
      role="img"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: c.hairline,
        paddingLeft: 12,
        paddingRight: 14,
        paddingVertical: 7,
      }}
    >
      <View style={{ width: 8, height: 8 }}>
        <View
          ref={ring}
          style={{
            position: "absolute",
            top: -2,
            left: -2,
            width: 12,
            height: 12,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: colors.green,
            opacity: 0,
          }}
        />
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green }} />
      </View>
      <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>Live</Text>
    </View>
  );
}

function Empty({ c, words }: { c: PageColors; words: string }): JSX.Element {
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 48 }}>
      <Ionicons name="pulse-outline" size={24} color={c.muted} />
      <Text style={{ ...webType.body, color: c.muted, textAlign: "center" }}>{words}</Text>
    </View>
  );
}

function OlderButton({ c, onPress }: { c: PageColors; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const [firstBorder] = useState(c.hairline);
  useHoverLift(button, hovered || focused, { y: -2 });
  useTweenTo(button, { borderColor: hovered || focused ? c.text : c.hairline }, 0.25);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: firstBorder,
        backgroundColor: c.page,
        paddingHorizontal: 18,
        paddingVertical: 10,
      }}
    >
      <Ionicons name="arrow-down" size={14} color={c.text} />
      <Text style={{ ...webType.small, fontWeight: "700", color: c.text }}>Show older</Text>
    </Pressable>
  );
}

/** "2 new ↑": changes that arrived while you were reading further down; it takes you up. */
function NewPill({
  c,
  count,
  onPress,
}: {
  c: PageColors;
  count: number;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const pill = useRef<ComponentRef<typeof Pressable>>(null);
  useEnterFrom(pill, { y: -12, opacity: 0, scale: 0.9 }, 0.45);
  useHoverLift(pill, hovered || focused, {
    y: -2,
    shadow: { rest: "0px 10px 26px rgba(0,0,0,0.22)", lifted: "0px 14px 30px rgba(0,0,0,0.28)" },
  });
  return (
    <Pressable
      ref={pill}
      accessibilityRole="button"
      accessibilityLabel={`${count} new ${count === 1 ? "change" : "changes"}. Go to the top.`}
      aria-live="polite"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        backgroundColor: c.accent,
        paddingHorizontal: 16,
        paddingVertical: 9,
        boxShadow: "0px 10px 26px rgba(0,0,0,0.22)",
      }}
    >
      <Ionicons name="arrow-up" size={14} color={c.accentText} />
      <Text style={{ ...webType.small, fontWeight: "700", color: c.accentText }}>{count} new</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Over the top of the page, centred; only the pill takes clicks.
  pillLayer: {
    position: "absolute",
    top: 16,
    left: 0,
    right: 0,
    alignItems: "center",
    pointerEvents: "box-none",
  },
});
