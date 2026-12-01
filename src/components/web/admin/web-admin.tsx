import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState, type JSX } from "react";
import { ActivityIndicator, ScrollView, useWindowDimensions, View } from "react-native";

import { api } from "@convex/_generated/api";

import { useToday } from "@/components/logs/log-days";
import { ruleValue } from "@/components/team-rules/rules";
import { colors, usePageColors } from "@/components/ui/theme";
import { useSignedInUser } from "@/lib/use-current-user";

import { WEB_PAGE_MAX_WIDTH } from "../page";
import { SIDEBAR_COLLAPSED_WIDTH } from "../web-theme";

import { AdminCard, TeamRulesCard } from "./admin-cards";
import {
  featuresByStage,
  goingLive,
  queueCounts,
  queueItems,
  QUEUE_KINDS,
  workInFlight,
} from "./admin-data";
import { AdminGlow, AdminHeader } from "./admin-header";
import { DecisionQueue, type QueueFilter } from "./decision-queue";
import { GoingLiveCard } from "./going-live-card";
import { StageFunnel } from "./stage-funnel";
import { WorkInFlight } from "./work-in-flight";

/** From this window width the right-hand column sits beside the page (as on the Board). */
const SIDE_BY_SIDE = 1400;
const SIDE_WIDTH = 360;
const GAP = 20;
const PAGE_PADDING = 36;

/**
 * The Admin tab on the website layout (a wide browser window), built from the three references the
 * team picked: PulseTrack's bold title, big numbers and activity cards (one queue of everything
 * waiting for you, longest waiting first), Crextio's row of progress pills (where the team's work
 * stands) and dark checklist (what's going live), and Salesforce's stage funnel, profile card and
 * detail list (features by stage, your shortcuts, the team rules). Every decision is made in the
 * task's side panel or on the feature page. The phone keeps its own tab ((tabs)/admin.tsx).
 */
export function WebAdmin(): JSX.Element {
  const user = useSignedInUser();
  const router = useRouter();
  const c = usePageColors();
  const { now, today } = useToday();
  const { width } = useWindowDimensions();
  const reviews = useQuery(api.reviews.waiting);
  const requests = useQuery(api.extensions.pending);
  const proposals = useQuery(api.tasks.proposals);
  const features = useQuery(api.features.list);
  const board = useQuery(api.tasks.board, {});
  const rules = useQuery(api.settings.list);
  const people = useQuery(api.users.list);
  const [filter, setFilter] = useState<QueueFilter>("all");

  const wide = width >= SIDE_BY_SIDE;
  // The main column's width, from the window's (never measured: see CLAUDE.md's website layout).
  const mainWidth =
    Math.min(width - SIDEBAR_COLLAPSED_WIDTH - 2 * PAGE_PADDING, WEB_PAGE_MAX_WIDTH) -
    (wide ? SIDE_WIDTH + GAP : 0);

  const openTask = (taskId: string) =>
    router.push({ pathname: "/tasks/[taskId]", params: { taskId } });
  const openFeature = (featureId: string) =>
    router.push({ pathname: "/features/[featureId]", params: { featureId } });

  // Everything on the page loaded first, so sections don't pop in above what you're reading.
  const loaded =
    reviews !== undefined &&
    requests !== undefined &&
    proposals !== undefined &&
    features !== undefined &&
    board !== undefined &&
    rules !== undefined &&
    people !== undefined;
  // A request saved before its window was kept is judged by the team's current window, as the
  // server and the task panel do.
  const lateWindow = ruleValue(rules, "extensionLateWindowHours");
  const queue = loaded
    ? queueItems(
        reviews,
        requests,
        proposals,
        now,
        typeof lateWindow === "number" ? lateWindow : 24
      )
    : [];
  const counts = queueCounts(queue);
  // A kind whose last item was decided falls back to everything, for good.
  if (filter !== "all" && loaded && counts[filter] === 0) setFilter("all");
  const shownFilter = filter !== "all" && counts[filter] > 0 ? filter : "all";
  const live = loaded ? goingLive(board) : [];
  const ready = live.filter((entry) => entry.ready).length;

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
        {/* Behind the top of the page, scrolling away with it. */}
        <AdminGlow />
        <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 26 }}>
          <AdminHeader
            today={today}
            stats={[
              // Until everything loads the numbers read "–" (not 0); one with nothing behind it
              // only tells, it doesn't filter.
              ...(["verification", "extension", "proposal"] as const).map((kind) => ({
                count: loaded ? counts[kind] : null,
                label: QUEUE_KINDS[kind].label,
                dot: QUEUE_KINDS[kind].dot,
                kind: loaded && counts[kind] > 0 ? kind : undefined,
              })),
              { count: loaded ? ready : null, label: "Ready to go live", dot: colors.green },
            ]}
            onNewFeature={() => router.push("/features/new")}
            onPick={setFilter}
          />

          {!loaded ? (
            <ActivityIndicator color={c.text} style={{ paddingVertical: 120 }} />
          ) : (
            <>
              <WorkInFlight {...workInFlight(board)} />
              <View
                style={{
                  flexDirection: wide ? "row" : "column",
                  alignItems: "flex-start",
                  gap: wide ? GAP : 28,
                }}
              >
                <View style={[{ gap: 30 }, wide ? { flex: 1, minWidth: 0 } : { width: "100%" }]}>
                  <DecisionQueue
                    items={queue}
                    counts={counts}
                    filter={shownFilter}
                    onFilter={setFilter}
                    columns={mainWidth >= 860 ? 3 : 2}
                    now={now}
                    onOpenTask={openTask}
                  />
                  <StageFunnel
                    stages={featuresByStage(features, board)}
                    now={now}
                    onOpenFeature={openFeature}
                  />
                </View>

                {/* Beside the page in a very wide window; below it otherwise, side by side (and
                    wrapping when there isn't room for three). */}
                <View
                  style={
                    wide
                      ? { width: SIDE_WIDTH, gap: GAP }
                      : {
                          width: "100%",
                          flexDirection: "row",
                          flexWrap: "wrap",
                          alignItems: "flex-start",
                          gap: GAP,
                        }
                  }
                >
                  <View style={wide ? undefined : styles.sideItem}>
                    <GoingLiveCard
                      features={live}
                      now={now}
                      onOpenFeature={openFeature}
                      onOpenBoard={() => router.push("/")}
                    />
                  </View>
                  <View style={wide ? undefined : styles.sideItem}>
                    <AdminCard
                      user={user}
                      shortcuts={[
                        {
                          label: "Invite someone",
                          icon: "person-add-outline",
                          onPress: () => router.push("/settings/people/invite"),
                        },
                        {
                          label: "People",
                          icon: "people-outline",
                          onPress: () => router.push("/settings/people"),
                        },
                        {
                          label: "Team rules",
                          icon: "options-outline",
                          onPress: () => router.push("/settings/team-rules"),
                        },
                        {
                          label: "Activity",
                          icon: "pulse-outline",
                          onPress: () => router.push("/activity"),
                        },
                      ]}
                    />
                  </View>
                  <View style={wide ? undefined : styles.sideItem}>
                    <TeamRulesCard
                      rules={rules}
                      people={people}
                      onOpenRules={() => router.push("/settings/team-rules")}
                    />
                  </View>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = {
  // Below the page: three side by side when there's room, each at least this wide.
  sideItem: { flexGrow: 1, flexBasis: 0, minWidth: 260 },
} as const;
