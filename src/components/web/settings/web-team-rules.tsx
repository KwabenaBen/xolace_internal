import { Ionicons } from "@expo/vector-icons";
import type { JSX } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { clock, hoursLabel, TIME_RULES, timeValue } from "@/components/team-rules/rules";
import { useTeamRules } from "@/components/team-rules/use-team-rules";
import { symbols } from "@/components/ui/sym";
import { colors, fonts, usePageColors } from "@/components/ui/theme";

import { webType } from "../web-theme";

import { SectionHeading, WebSettingsFrame } from "./settings-frame";
import {
  BigValue,
  CardRow,
  ChangeButton,
  InfoNote,
  RuleLabel,
  SettingsCard,
} from "./settings-parts";

/**
 * Team rules on a computer: the phone's panels as cards. The admin task reviewer across the top
 * (who, and what's worth knowing, such as an invite not yet used), then the digest and reminder
 * times, the late window and the time zone (locked: every date is GMT). Admins change each in the
 * phone's sheets (a dialog here); everyone else reads them.
 */
export function WebTeamRules(): JSX.Element {
  const c = usePageColors();
  const team = useTeamRules();
  const { reviewer, isAdmin } = team;
  const changeReviewer = team.edit("reviewer");
  const changeLateWindow = team.edit("lateWindow");

  return (
    <WebSettingsFrame section="rules">
      <SectionHeading
        c={c}
        title="Team rules"
        line={
          isAdmin
            ? "The same for everyone. Change one and it applies straight away."
            : "The same for everyone. Only admins can change them."
        }
      />
      {!team.loaded ? (
        <ActivityIndicator color={c.text} style={{ paddingVertical: 80 }} />
      ) : (
        <>
          <SettingsCard c={c} span lift={changeReviewer !== undefined}>
            <RuleLabel c={c} icon="shield-checkmark-outline" label="Admin task reviewer" />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Avatar
                size={44}
                fill={pastelFor(
                  reviewer.kind === "person" ? reviewer.person._id : team.reviewerName
                )}
                name={reviewer.kind === "person" ? reviewer.person.name : undefined}
                symbol={
                  reviewer.kind === "person"
                    ? undefined
                    : reviewer.kind === "invited"
                      ? symbols.invite
                      : symbols.add
                }
                dim={reviewer.kind === "person" && !reviewer.person.isActive}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: fonts.extraBold,
                    fontSize: 24,
                    letterSpacing: -0.6,
                    color: c.text,
                  }}
                >
                  {team.reviewerName}
                </Text>
                <Text numberOfLines={1} style={{ ...webType.small, color: c.muted }}>
                  {team.reviewerLine === "Tap to choose someone"
                    ? "Choose someone with Change"
                    : team.reviewerLine}
                </Text>
              </View>
            </View>
            <Text style={{ ...webType.small, color: c.muted }}>
              Verifies the tasks an admin owns, so nobody approves their own work.
            </Text>
            {team.warning !== undefined ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 8,
                  borderRadius: 12,
                  backgroundColor: c.panelRaised,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    marginTop: 6,
                    backgroundColor: colors.yellow,
                  }}
                />
                <Text style={{ ...webType.small, flex: 1, color: c.text }}>{team.warning}</Text>
              </View>
            ) : null}
            {changeReviewer !== undefined ? (
              <ChangeButton
                c={c}
                icon="person-outline"
                spoken={`Change the admin task reviewer, now ${team.reviewerName}`}
                onPress={changeReviewer}
              />
            ) : null}
          </SettingsCard>

          <CardRow>
            {(["morningDigestTime", "dailyLogReminderTime"] as const).map((key) => {
              const value = clock(timeValue(team.rules, key));
              const change = team.edit(key);
              return (
                <SettingsCard key={key} c={c} lift={change !== undefined}>
                  <RuleLabel
                    c={c}
                    icon={key === "morningDigestTime" ? "notifications-outline" : "moon-outline"}
                    label={TIME_RULES[key].title}
                  />
                  <BigValue c={c} value={value} size={30} />
                  <Text style={{ ...webType.small, color: c.muted }}>{TIME_RULES[key].note}</Text>
                  {change !== undefined ? (
                    <ChangeButton
                      c={c}
                      spoken={`Change the ${TIME_RULES[key].title.toLowerCase()} time, now ${value}`}
                      onPress={change}
                    />
                  ) : null}
                </SettingsCard>
              );
            })}
          </CardRow>

          <CardRow>
            <SettingsCard c={c} lift={changeLateWindow !== undefined}>
              <RuleLabel c={c} icon="hourglass-outline" label="Late window" />
              <BigValue c={c} value={hoursLabel(team.lateHours)} size={30} />
              <Text style={{ ...webType.small, color: c.muted }}>
                An approved request for more time counts as late if it was asked for less than{" "}
                {hoursLabel(team.lateHours)} before the deadline, or isn&apos;t a scope change.
              </Text>
              {changeLateWindow !== undefined ? (
                <ChangeButton
                  c={c}
                  icon="options-outline"
                  spoken={`Change the late window, now ${hoursLabel(team.lateHours)}`}
                  onPress={changeLateWindow}
                />
              ) : null}
            </SettingsCard>
            <SettingsCard c={c}>
              <RuleLabel c={c} icon="globe-outline" label="Time zone" />
              <BigValue c={c} value={team.zone} size={30} />
              <Text style={{ ...webType.small, color: c.muted }}>
                The times above are in this zone. Deadlines and daily logs are counted in GMT.
              </Text>
              <View
                role="img"
                aria-label="Locked: the time zone can't be changed"
                style={{
                  alignSelf: "flex-start",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: c.hairline,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Ionicons name="lock-closed" size={13} color={c.muted} />
                <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>
                  Can&apos;t be changed
                </Text>
              </View>
            </SettingsCard>
          </CardRow>

          <InfoNote c={c} icon="document-text-outline">
            {isAdmin
              ? "Changes apply to everyone straight away, and each one is kept in the activity log."
              : "Only admins can change team rules. Ask one if something needs to change."}
          </InfoNote>
        </>
      )}
      {team.overlay}
    </WebSettingsFrame>
  );
}
