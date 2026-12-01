import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef, type JSX, type ReactNode } from "react";
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { api } from "@convex/_generated/api";
import { relativeDay, shortDay } from "@convex/lib/dates";
import type { TaskView } from "@convex/lib/views";

import { boardGroupsFor, proposalGroups, type BoardListView } from "@/components/board/board-lists";
import type { BoardGroup } from "@/components/board/board-stats";
import { useToday } from "@/components/logs/log-days";
import { ruleValue } from "@/components/team-rules/rules";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { Breadcrumb, SlidingTabs, WEB_PAGE_MAX_WIDTH } from "../page";
import { SIDEBAR_COLLAPSED_WIDTH, sticky, webType } from "../web-theme";

import { FeatureGroup, type Aside } from "./feature-group";
import { EmptyCard, RequestCard } from "./list-cards";
import {
  byUrgency,
  capitalised,
  daysLate,
  dueDay,
  firstName,
  inBand,
  inReview,
  keepTasks,
  LATE_BANDS,
  LIST_ORDER,
  LISTS,
  nextDeadlineAfterWeek,
  nextSevenDays,
  peopleIn,
  waitedFor,
  waitingLongest,
  tasksWaitingOnYou,
  byWaiting,
  withWhom,
  wouldBeLate,
  type Request,
} from "./lists-data";
import { HowLateCard, NextDaysCard, SpotlightCard, WaitingKindsCard } from "./side-cards";

/** From this window width the two cards sit in a column beside the lists (as on the Board). */
const SIDE_BY_SIDE = 1400;
const SIDE_WIDTH = 360;
const GAP = 20;
const PAGE_PADDING = 36;
/** The requests for more time go two to a row from this main-column width. */
const TWO_REQUESTS = 760;
/** The side column only stays in view on windows at least this tall (it's about 600 px). */
const STICKY_FROM_HEIGHT = 720;

/**
 * The Board's lists on the website layout (a wide browser window): due this week, overdue and
 * waiting, from the Board's own Learnify pin so they read as part of it: the Board's big title and
 * owner chips, pills to move between the lists, its dark "Next up" card as the one thing to look
 * at first, an "At a glance"-style card (how late, the next seven days, or what's waiting), and
 * each feature as its pastel card holding its tasks as the "Coming up" table's rows. The phone
 * keeps its own pages (board/[view].tsx).
 */
export function WebBoardList({ view }: { view: BoardListView }): JSX.Element {
  const user = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const { now } = useToday();
  const { width, height } = useWindowDimensions();
  const board = useQuery(api.tasks.board, {});
  const proposals = useQuery(api.tasks.proposals);
  const requests = useQuery(api.extensions.pending);
  const reviews = useQuery(api.reviews.waiting);
  const rules = useQuery(api.settings.list);
  const [owner, setOwner] = useState<string>("all");
  // Overdue: a "how late" band; Due this week: one of the next seven days (0 = today).
  const [band, setBand] = useState<number | null>(null);
  const [day, setDay] = useState<number | null>(null);
  // The Waiting page's sections, for Waiting on's rows to scroll to.
  const reviewSection = useRef<ComponentRef<typeof View>>(null);
  const requestSection = useRef<ComponentRef<typeof View>>(null);
  const proposalSection = useRef<ComponentRef<typeof View>>(null);

  const wide = width >= SIDE_BY_SIDE;
  // The main column's width, from the window's (never measured: see CLAUDE.md's website layout).
  const mainWidth =
    Math.min(width - SIDEBAR_COLLAPSED_WIDTH - 2 * PAGE_PADDING, WEB_PAGE_MAX_WIDTH) -
    (wide ? SIDE_WIDTH + GAP : 0);
  const loaded =
    board !== undefined &&
    proposals !== undefined &&
    requests !== undefined &&
    reviews !== undefined &&
    rules !== undefined;

  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const openFeature = (featureId: string) =>
    router.push({ pathname: "/features/[featureId]", params: { featureId } });
  const goTo = (next: BoardListView) =>
    router.replace({ pathname: "/board/[view]", params: { view: next } });

  // Each list, whole (the counts on the pills) and narrowed to the chosen person.
  const overdue = loaded ? byUrgency(boardGroupsFor("overdue", board, now)) : [];
  const dueSoon = loaded ? byUrgency(boardGroupsFor("due-this-week", board, now)) : [];
  const review = loaded ? inReview(board) : [];
  const asked: Request[] = requests ?? [];
  const proposed = loaded ? proposalGroups(proposals.proposals, proposals.features) : [];
  const taskCount = (groups: BoardGroup[]) => groups.reduce((n, g) => n + g.tasks.length, 0);
  const counts: Record<BoardListView, number> = {
    "due-this-week": taskCount(dueSoon),
    overdue: taskCount(overdue),
    waiting: taskCount(review) + asked.length + taskCount(proposed),
  };

  const people = peopleIn(
    view === "waiting"
      ? [
          ...review.flatMap((g) => g.tasks.map((t) => t.owner)),
          ...asked.map((r) => r.request.requester),
          ...proposed.flatMap((g) => g.tasks.map((t) => t.proposer)),
        ]
      : (view === "overdue" ? overdue : dueSoon).flatMap((g) => g.tasks.map((t) => t.owner)),
    user._id
  );
  // Someone whose last item left the list falls back to everyone.
  if (owner !== "all" && loaded && !people.some((p) => p.person._id === owner)) setOwner("all");
  const mine = (person: { _id: string } | null) => owner === "all" || person?._id === owner;
  const ownedBy = (task: TaskView) => mine(task.owner);

  const youDecide = loaded
    ? tasksWaitingOnYou(reviews, user.role === "admin" ? proposals.proposals : null)
    : new Map<string, "Review" | "Verify">();
  const lateWindow = ruleValue(rules, "extensionLateWindowHours");
  const windowHours = typeof lateWindow === "number" ? lateWindow : 24;
  const ownerName = (task: TaskView) =>
    task.owner === null ? "No owner" : task.owner._id === user._id ? "You" : task.owner.name;

  // The spotlight and the glance card, for this list.
  let spotlight: JSX.Element | null = null;
  let glance: JSX.Element | null = null;
  let body: ReactNode = null;
  if (loaded && view === "overdue") {
    // Re-sorted: a feature's earliest task may be someone else's.
    const theirs = byUrgency(keepTasks(overdue, ownedBy));
    const worstGroup = theirs.at(0);
    const worst = worstGroup?.tasks[0];
    spotlight =
      worst !== undefined && worstGroup !== undefined ? (
        <SpotlightCard
          label="Most overdue"
          status={worst.status}
          title={worst.title}
          sub={worstGroup.feature.title}
          big={relativeDay(worst.deadline ?? now, now)}
          bigColor={colors.red}
          person={worst.owner}
          personWords={`${ownerName(worst)} · was due ${shortDay(worst.deadline ?? now, now)}`}
          button={{ label: "Open task", onPress: () => openTask(worst._id) }}
        />
      ) : (
        <SpotlightCard
          label="Overdue"
          title="Nothing is overdue"
          big="All on time"
          bigColor={colors.green}
          button={null}
        />
      );
    const bandCounts = LATE_BANDS.map((_, i) =>
      theirs.reduce((n, g) => n + g.tasks.filter((t) => inBand(t, i, now)).length, 0)
    );
    glance = <HowLateCard c={c} counts={bandCounts} band={band} onBand={setBand} />;
    const shown = band === null ? theirs : keepTasks(theirs, (t) => inBand(t, band, now));
    body =
      counts.overdue === 0 ? (
        <EmptyCard title="Nothing is overdue" words="Every task is on time." />
      ) : shown.length === 0 ? (
        <Quiet c={c} words="Nothing here for this person or band." />
      ) : (
        shown.map((group, i) => (
          <FeatureGroup
            key={group.feature._id}
            group={group}
            now={now}
            meId={user._id}
            asideLabel="Late"
            aside={(task): Aside => ({
              main: `${daysLate(task, now)} ${daysLate(task, now) === 1 ? "day" : "days"} late`,
              sub: task.deadline !== undefined ? `was due ${shortDay(task.deadline, now)}` : "",
              late: true,
            })}
            index={i}
            onOpenTask={openTask}
            onOpenFeature={openFeature}
          />
        ))
      );
  } else if (loaded && view === "due-this-week") {
    const theirs = byUrgency(keepTasks(dueSoon, ownedBy));
    const next = theirs.at(0)?.tasks[0];
    const after = nextDeadlineAfterWeek(board, now);
    spotlight =
      next !== undefined ? (
        <SpotlightCard
          label="Due next"
          status={next.status}
          title={next.title}
          sub={theirs[0].feature.title}
          big={capitalised(relativeDay(next.deadline ?? now, now))}
          bigColor={colors.yellow}
          person={next.owner}
          personWords={`${ownerName(next)} · ${shortDay(next.deadline ?? now, now)}`}
          button={{ label: "Open task", onPress: () => openTask(next._id) }}
        />
      ) : after !== null && owner === "all" ? (
        <SpotlightCard
          label="Next deadline"
          status={after.task.status}
          title={after.task.title}
          sub={after.feature.title}
          big={shortDay(after.task.deadline ?? now, now)}
          bigColor={colors.yellow}
          person={after.task.owner}
          personWords={`${ownerName(after.task)} · ${relativeDay(after.task.deadline ?? now, now)}`}
          button={{ label: "Open task", onPress: () => openTask(after.task._id) }}
        />
      ) : (
        <SpotlightCard
          label="Due this week"
          title="Nothing is due"
          big="All clear"
          bigColor={colors.green}
          button={null}
        />
      );
    const dayCounts = Array.from({ length: 7 }, (_, i) =>
      theirs.reduce((n, g) => n + g.tasks.filter((t) => dueDay(t, now) === i).length, 0)
    );
    glance = (
      <NextDaysCard c={c} days={nextSevenDays(now)} counts={dayCounts} day={day} onDay={setDay} />
    );
    const shown = day === null ? theirs : keepTasks(theirs, (t) => dueDay(t, now) === day);
    body =
      counts["due-this-week"] === 0 ? (
        <EmptyCard
          title="Nothing is due in the next 7 days"
          words="The team is clear for the week."
          next={
            after !== null
              ? {
                  label: `Next deadline: ${shortDay(after.task.deadline ?? now, now)} · ${after.task.title}`,
                  onPress: () => openTask(after.task._id),
                }
              : undefined
          }
        />
      ) : shown.length === 0 ? (
        <Quiet c={c} words="Nothing here for this person or day." />
      ) : (
        shown.map((group, i) => (
          <FeatureGroup
            key={group.feature._id}
            group={group}
            now={now}
            meId={user._id}
            asideLabel="Due"
            aside={(task): Aside => ({
              main: capitalised(relativeDay(task.deadline ?? now, now)),
              sub: task.deadline !== undefined ? shortDay(task.deadline, now) : "",
            })}
            index={i}
            onOpenTask={openTask}
            onOpenFeature={openFeature}
          />
        ))
      );
  } else if (loaded && view === "waiting") {
    // Oldest first, so the page reads from what's waited longest (the spotlight's pick).
    const theirReview = byWaiting(keepTasks(review, ownedBy), (t) => t.submittedAt);
    const theirAsked = asked
      .filter((r) => mine(r.request.requester))
      .sort((a, b) => a.request.requestedAt - b.request.requestedAt);
    const theirProposed = byWaiting(
      keepTasks(proposed, (t) => mine(t.proposer)),
      (t) => t._creationTime
    );
    const longest = waitingLongest(theirReview, theirAsked, theirProposed);
    if (longest === null) {
      spotlight = (
        <SpotlightCard
          label="Waiting"
          title="Nothing is waiting"
          big="All decided"
          bigColor={colors.green}
          button={null}
        />
      );
    } else if (longest.kind === "request") {
      const { request, task, feature } = longest.request;
      const verb = longest.request.canDecide ? "Decide" : undefined;
      const asker = request.requester;
      spotlight = (
        <SpotlightCard
          label="Waiting longest"
          title={task.title}
          sub={`${feature.title} · more time until ${shortDay(request.requestedDeadline, now)}`}
          big={waitedFor(longest.since, now)}
          bigColor={colors.lavender}
          person={request.requester}
          personWords={`${asker === null ? "Someone" : asker._id === user._id ? "You" : asker.name} · asked ${shortDay(longest.since, now)}`}
          button={{ label: verb ?? "Open task", onPress: () => openTask(task._id) }}
        />
      );
    } else {
      const { task, feature } = longest;
      const proposal = task.status === "proposed";
      const verb = youDecide.get(task._id);
      const person = proposal ? task.proposer : task.owner;
      spotlight = (
        <SpotlightCard
          label="Waiting longest"
          status={task.status}
          title={task.title}
          sub={
            proposal
              ? `${feature.title} · a proposal`
              : `${feature.title} · ${withWhom(task, user._id, verb === "Verify")}`
          }
          big={waitedFor(longest.since, now)}
          bigColor={colors.lavender}
          person={person}
          personWords={`${person === null ? "Someone" : person._id === user._id ? "You" : person.name} · ${proposal ? "proposed" : "submitted"} ${shortDay(longest.since, now)}`}
          button={{ label: verb ?? "Open task", onPress: () => openTask(task._id) }}
        />
      );
    }
    const jump = (ref: { current: unknown }) =>
      (ref.current as HTMLElement | null)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    glance = (
      <WaitingKindsCard
        c={c}
        kinds={[
          {
            label: "Reviews",
            count: taskCount(theirReview),
            dot: colors.violet,
            onPress: () => jump(reviewSection),
          },
          {
            label: "More time asked for",
            count: theirAsked.length,
            dot: colors.yellow,
            onPress: () => jump(requestSection),
          },
          {
            label: "Proposals",
            count: taskCount(theirProposed),
            dot: colors.rose,
            onPress: () => jump(proposalSection),
          },
        ]}
      />
    );
    body =
      counts.waiting === 0 ? (
        <EmptyCard
          title="Nothing is waiting for a decision"
          words="Reviews, requests for more time and proposals show up here."
        />
      ) : (
        <>
          <Section c={c} title="In review" count={taskCount(theirReview)} anchor={reviewSection}>
            {theirReview.length === 0 ? (
              <Quiet c={c} words="Nothing is in review." />
            ) : (
              theirReview.map((group, i) => (
                <FeatureGroup
                  key={group.feature._id}
                  group={group}
                  now={now}
                  meId={user._id}
                  asideLabel="With"
                  aside={(task): Aside => ({
                    main: withWhom(task, user._id, youDecide.get(task._id) === "Verify"),
                    sub:
                      task.status === "submitted" && task.submittedAt !== undefined
                        ? `submitted ${shortDay(task.submittedAt, now)}`
                        : "",
                  })}
                  index={i}
                  headingLevel={3}
                  onOpenTask={openTask}
                  onOpenFeature={openFeature}
                />
              ))
            )}
          </Section>
          <Section
            c={c}
            title="More time asked for"
            count={theirAsked.length}
            anchor={requestSection}
          >
            {theirAsked.length === 0 ? (
              <Quiet c={c} words="No requests for more time." />
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
                {theirAsked.map((item, i) => (
                  <View
                    key={item.request._id}
                    style={{
                      width: mainWidth >= TWO_REQUESTS ? "48.8%" : "100%",
                      flexGrow: 1,
                    }}
                  >
                    <RequestCard
                      item={item}
                      now={now}
                      late={wouldBeLate(item, windowHours)}
                      yours={item.canDecide}
                      index={i}
                      onOpen={() => openTask(item.task._id)}
                    />
                  </View>
                ))}
              </View>
            )}
          </Section>
          <Section
            c={c}
            title="Proposals"
            count={taskCount(theirProposed)}
            anchor={proposalSection}
          >
            {theirProposed.length === 0 ? (
              <Quiet c={c} words="No proposals are waiting." />
            ) : (
              theirProposed.map((group, i) => (
                <FeatureGroup
                  key={group.feature._id}
                  group={group}
                  now={now}
                  meId={user._id}
                  asideLabel="Proposed by"
                  aside={(task): Aside => ({
                    main:
                      task.proposer === null
                        ? "Someone"
                        : task.proposer._id === user._id
                          ? "You"
                          : firstName(task.proposer.name),
                    sub: `on ${shortDay(task._creationTime, now)}`,
                  })}
                  index={i}
                  headingLevel={3}
                  onOpenTask={openTask}
                  onOpenFeature={openFeature}
                />
              ))
            )}
          </Section>
        </>
      );
  }

  const meta = LISTS[view];
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: PAGE_PADDING,
          paddingTop: 22,
          paddingBottom: 56,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 20 }}>
          <Breadcrumb
            trail={[{ label: "Board", onPress: () => router.navigate("/") }]}
            current={meta.label}
          />
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 16,
              marginTop: -6,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Text
                accessibilityRole="header"
                aria-level={1}
                style={{
                  fontFamily: fonts.black,
                  fontSize: 44,
                  lineHeight: 50,
                  letterSpacing: -1.4,
                  color: c.text,
                }}
              >
                {meta.label}
              </Text>
              {loaded ? (
                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: c.hairline,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ ...webType.small, fontWeight: "700", color: c.text }}>
                    {view === "waiting"
                      ? `${counts.waiting} waiting`
                      : `${counts[view]} ${counts[view] === 1 ? "task" : "tasks"}`}
                  </Text>
                </View>
              ) : null}
            </View>
            <SlidingTabs<BoardListView>
              variant="pills"
              label="Board lists"
              value={view}
              onChange={goTo}
              tabs={LIST_ORDER.map((list) => ({
                value: list,
                label: LISTS[list].label,
                dot: LISTS[list].dot,
                ...(loaded ? { count: counts[list] } : {}),
              }))}
            />
          </View>
          <Text style={{ ...webType.small, color: c.muted, marginTop: -10 }}>{meta.subtitle}</Text>

          {!loaded ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
          ) : (
            <>
              {people.length > 0 ? (
                <SlidingTabs<string>
                  variant="pills"
                  label="Whose tasks"
                  value={owner}
                  onChange={setOwner}
                  tabs={[
                    { value: "all", label: "Everyone", count: counts[view] },
                    ...people.map(({ person, count }) => ({
                      value: person._id as string,
                      label: person._id === user._id ? "You" : firstName(person.name),
                      count,
                    })),
                  ]}
                />
              ) : null}
              {!wide ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
                  <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 300 }}>{spotlight}</View>
                  <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 300 }}>{glance}</View>
                </View>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: GAP }}>
                <View style={{ flex: 1, minWidth: 0, gap: 16 }}>{body}</View>
                {wide ? (
                  <View
                    style={{
                      width: SIDE_WIDTH,
                      gap: GAP,
                      // Stays in view while the lists scroll, when the window is tall enough to
                      // show both cards whole.
                      ...(height >= STICKY_FROM_HEIGHT ? sticky(18) : {}),
                    }}
                  >
                    {spotlight}
                    {glance}
                  </View>
                ) : null}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** One of the Waiting page's three parts: a heading with its count, then its cards. */
function Section({
  c,
  title,
  count,
  anchor,
  children,
}: {
  c: PageColors;
  title: string;
  count: number;
  anchor: { current: ComponentRef<typeof View> | null };
  children: ReactNode;
}): JSX.Element {
  return (
    <View ref={anchor} style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 6 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 20, letterSpacing: -0.4, color: c.text }}
        >
          {title}
        </Text>
        <Text style={{ ...webType.small, color: c.muted }}>{count}</Text>
      </View>
      {children}
    </View>
  );
}

/** A filter that leaves nothing. */
function Quiet({ c, words }: { c: PageColors; words: string }): JSX.Element {
  return <Text style={{ ...webType.body, color: c.muted, paddingVertical: 6 }}>{words}</Text>;
}
