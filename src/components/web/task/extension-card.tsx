import { Ionicons } from "@expo/vector-icons";
import { useState, type JSX, type ReactNode } from "react";
import { Text, View } from "react-native";

import type { Id } from "@convex/_generated/dataModel";
import { calendarDaysBetween, longDay, shortDay } from "@convex/lib/dates";
import type { ExtensionType } from "@convex/lib/validators";

import { timeAgo } from "@/components/activity/describe";
import { Avatar, pastelFor } from "@/components/people/avatar";
import { waitingFor } from "@/components/task/deciders";
import {
  extensionVerdict,
  useExtensionDecision,
  type ExtensionRequest,
} from "@/components/task/use-extension-decision";
import type { TaskExtensions } from "@/components/task/use-task-state";
import { colors, usePageColors, type PageColors } from "@/components/ui/theme";
import { EXTENSION_TYPE_LABELS } from "@/constants/labels";

import { webType } from "../web-theme";

import {
  ButtonPair,
  CardHead,
  ErrorLine,
  Hint,
  NoteField,
  TaskCard,
  WideButton,
  type IconName,
} from "./card-parts";

const TYPES = Object.keys(EXTENSION_TYPE_LABELS) as ExtensionType[];

/**
 * A request for more time waiting for a decision, on the website's task panel, after GetDone's
 * "Create a new task" form card: a yellow edge, then icon rows for the new deadline (the old one
 * struck through, and how many days it adds), why (the type, as pills), who asked, their reason,
 * and what approving would do. The decider answers right here (Decline with a reason, Approve
 * with an optional note); whoever asked can withdraw it. The phone's peach sticker
 * (task/extension-panel.tsx) shares the logic (use-extension-decision.ts). Key it by the
 * request's id, so a new request starts clean.
 */
export function WebExtensionCard({
  data,
  pending,
  featureDeadline,
  windowHours,
  now,
  myId,
  alreadyLate,
  approveBlock,
}: {
  data: TaskExtensions;
  pending: ExtensionRequest;
  featureDeadline: number;
  windowHours: number;
  now: number;
  myId: Id<"users">;
  /** The task already counts as late (that never goes back). */
  alreadyLate: boolean;
  /** Why it can only be declined now (the server refuses approving), or null. */
  approveBlock: string | null;
}): JSX.Element {
  const c = usePageColors();
  const d = useExtensionDecision({ pending, featureDeadline, windowHours, myId, now });
  // Which button was pressed (Withdraw spins on its own).
  const [withdrawing, setWithdrawing] = useState(false);
  const days = calendarDaysBetween(pending.currentDeadline, pending.requestedDeadline);
  const asker = pending.requester?.name ?? "The owner";
  const late = alreadyLate || d.late;

  return (
    <TaskCard c={c} edge={colors.yellow} label="Request for more time">
      <CardHead
        c={c}
        icon="time-outline"
        tile={colors.yellow}
        title={data.canDecide ? "Yours to decide" : "More time asked for"}
        line={`Asked by ${asker} · ${timeAgo(pending.requestedAt, now)}`}
        chip="More time"
        chipFill={colors.yellow}
      />

      <FormRow c={c} icon="calendar-outline" label="New deadline">
        <View
          accessible
          accessibilityLabel={`From ${longDay(pending.currentDeadline)} to ${longDay(pending.requestedDeadline)}, ${days} ${days === 1 ? "day" : "days"} more`}
          style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}
        >
          <Text style={{ ...webType.body, color: c.muted, textDecorationLine: "line-through" }}>
            {shortDay(pending.currentDeadline, now)}
          </Text>
          <Ionicons name="arrow-forward" size={14} color={c.text} />
          <Text style={{ ...webType.body, fontWeight: "700", color: c.text }}>{d.until}</Text>
          <View
            style={{
              borderRadius: 999,
              backgroundColor: c.panelRaised,
              paddingHorizontal: 8,
              paddingVertical: 2,
            }}
          >
            <Text style={{ ...webType.tiny, fontSize: 11, fontWeight: "700", color: c.text }}>
              +{days} {days === 1 ? "day" : "days"}
            </Text>
          </View>
        </View>
      </FormRow>

      <FormRow c={c} icon="pricetag-outline" label="Why">
        <View
          accessible
          accessibilityLabel={EXTENSION_TYPE_LABELS[pending.type]}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
        >
          {TYPES.map((type) => {
            const on = type === pending.type;
            return (
              <View
                key={type}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: on ? colors.yellow : c.hairline,
                  backgroundColor: on ? colors.yellow : "transparent",
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                }}
              >
                <Text
                  style={{ ...webType.tiny, fontWeight: "600", color: on ? colors.ink : c.muted }}
                >
                  {EXTENSION_TYPE_LABELS[type]}
                </Text>
              </View>
            );
          })}
        </View>
      </FormRow>

      <FormRow c={c} icon="person-outline" label="Asked by">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {pending.requester !== null ? (
            <Avatar
              size={26}
              fill={pastelFor(pending.requester._id)}
              name={pending.requester.name}
            />
          ) : null}
          <Text style={{ ...webType.body, color: c.text }}>{asker}</Text>
        </View>
      </FormRow>

      <FormRow c={c} icon="document-text-outline" label="Reason">
        <Text selectable style={{ ...webType.body, color: c.text }}>
          {pending.reason}
        </Text>
      </FormRow>

      <FormRow c={c} icon="alert-circle-outline" label="If approved">
        <View style={{ gap: 6, alignItems: "flex-start" }}>
          <Verdict c={c} dot={late ? colors.red : colors.green}>
            {extensionVerdict(alreadyLate, d.late)}
          </Verdict>
          {d.movesFeature ? (
            <Verdict c={c} dot={colors.peach}>
              It&apos;s past the feature&apos;s deadline ({shortDay(featureDeadline, now)}), so
              approving moves the feature too.
            </Verdict>
          ) : null}
        </View>
      </FormRow>

      {!data.canDecide ? (
        <View style={{ gap: 10 }}>
          <ErrorLine c={c} error={d.error} />
          {d.isAsker ? (
            <>
              <ButtonPair>
                <WideButton
                  c={c}
                  label="Withdraw the request"
                  variant="danger"
                  busy={d.busy && withdrawing}
                  onPress={() => {
                    setWithdrawing(true);
                    d.withdraw();
                  }}
                />
              </ButtonPair>
              <Hint c={c} text={waitingFor(data.decider)} />
            </>
          ) : (
            <Hint c={c} text={waitingFor(data.decider)} center={false} />
          )}
        </View>
      ) : d.mode === null ? (
        <View style={{ gap: 10 }}>
          {approveBlock !== null ? <Hint c={c} text={approveBlock} center={false} /> : null}
          <ButtonPair>
            <WideButton
              c={c}
              label="Decline"
              variant="ghost"
              onPress={() => d.setMode("decline")}
            />
            {approveBlock === null ? (
              <WideButton c={c} label="Approve" onPress={() => d.setMode("approve")} />
            ) : null}
          </ButtonPair>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={{ ...webType.body, fontWeight: "700", color: c.text }}>
            {d.mode === "approve" ? `Move it to ${d.until}?` : `Tell ${d.who} why not`}
          </Text>
          <View style={{ flexDirection: "row" }}>
            <NoteField
              c={c}
              label={d.mode === "approve" ? "Note (optional)" : `Tell ${d.who} why not`}
              value={d.note}
              onChange={d.setNote}
              placeholder={
                d.mode === "approve"
                  ? "A note for them (optional)"
                  : "e.g. The launch date is fixed"
              }
              maxLength={1000}
              autoFocus
            />
          </View>
          <ErrorLine c={c} error={d.error} />
          <ButtonPair>
            <WideButton
              c={c}
              label="Not now"
              variant="ghost"
              disabled={d.busy}
              onPress={d.cancel}
            />
            <WideButton
              c={c}
              label={d.mode === "approve" ? "Approve" : "Decline it"}
              busy={d.busy}
              onPress={() => d.send(d.mode === "approve")}
            />
          </ButtonPair>
        </View>
      )}
    </TaskCard>
  );
}

/** One of the form card's rows: an icon, its label, then the value. */
function FormRow({
  c,
  icon,
  label,
  children,
}: {
  c: PageColors;
  icon: IconName;
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <View style={{ paddingTop: 2 }}>
        <Ionicons name={icon} size={17} color={c.muted} />
      </View>
      <Text style={{ ...webType.tiny, width: 84, paddingTop: 3, color: c.muted }}>{label}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

/** What approving would do, as a chip with a coloured dot (red: counts as late). */
function Verdict({
  c,
  dot,
  children,
}: {
  c: PageColors;
  dot: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        maxWidth: "100%",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.page,
        paddingHorizontal: 12,
        paddingVertical: 5,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: dot }} />
      <Text style={{ ...webType.tiny, flexShrink: 1, fontWeight: "600", color: c.text }}>
        {children}
      </Text>
    </View>
  );
}
