import type { JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { RuleRow } from "@/components/team-rules/rule-row";
import { clock, hoursLabel, TIME_RULES, timeValue } from "@/components/team-rules/rules";
import { useTeamRules } from "@/components/team-rules/use-team-rules";
import { DetailPage, PageLoading, useGoBack, usePageSize } from "@/components/ui/detail-page";
import { PageHeader } from "@/components/ui/page-header";
import { WarningNote } from "@/components/ui/save-sheet";
import { Panel } from "@/components/ui/panel";
import { Sym, symbols } from "@/components/ui/sym";
import { fonts, usePageColors } from "@/components/ui/theme";
import { WebTeamRules } from "@/components/web/settings/web-team-rules";
import { useIsDesktop } from "@/lib/use-desktop";

/**
 * Settings → Team rules: the rules Cadence runs on, the same for everyone. Everyone can read
 * them; admins tap one to change it in a sheet (the server checks that too, convex/settings.ts).
 * The time zone is shown, not changed: every date in Cadence is counted in GMT.
 */
export default function TeamRulesScreen(): JSX.Element {
  return useIsDesktop() ? <WebTeamRules /> : <PhoneTeamRules />;
}

function PhoneTeamRules(): JSX.Element {
  const team = useTeamRules();
  const { isAdmin, rules, reviewer, warning, zone, lateHours, edit, reviewerName, reviewerLine } =
    team;
  const goBack = useGoBack();
  const { s, content } = usePageSize();
  const c = usePageColors();

  const header = (
    <PageHeader
      s={s}
      title="Team rules"
      subtitle={
        isAdmin
          ? "The same for everyone. Tap one to change it."
          : "The same for everyone. Only admins can change them."
      }
      onBack={goBack}
    />
  );

  if (!team.loaded) {
    return (
      <DetailPage title="Team rules" content={content}>
        <View style={{ gap: 22 * s }}>
          {header}
          <PageLoading />
        </View>
      </DetailPage>
    );
  }

  const muted = { fontFamily: fonts.medium, fontSize: 13 * s, lineHeight: 19 * s, color: c.muted };

  return (
    <DetailPage title="Team rules" content={content}>
      <View style={{ gap: 22 * s }}>
        {header}

        <Panel s={s} title="Admin task reviewer">
          <Pressable
            disabled={!isAdmin}
            onPress={edit("reviewer")}
            accessibilityRole={isAdmin ? "button" : undefined}
            accessibilityLabel={`Admin task reviewer: ${reviewerName}, ${reviewerLine}`}
            accessibilityHint={isAdmin ? "Choose who verifies the tasks an admin owns" : undefined}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12 * s,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Avatar
              size={52 * s}
              fill={pastelFor(reviewer.kind === "person" ? reviewer.person._id : reviewerName)}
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
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                style={{ fontFamily: fonts.extraBold, fontSize: 17 * s, color: c.text }}
              >
                {reviewerName}
              </Text>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={muted}>
                {reviewerLine}
              </Text>
            </View>
            {isAdmin ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 14 * s, color: c.text }}>
                  Change
                </Text>
                <Sym symbol={symbols.forward} size={12 * s} color={c.muted} weight="semibold" />
              </View>
            ) : null}
          </Pressable>
          <Text maxFontSizeMultiplier={1.4} style={muted}>
            Verifies the tasks an admin owns, so nobody approves their own work.
          </Text>
          {warning !== undefined ? <WarningNote text={warning} /> : null}
        </Panel>

        <Panel s={s} title="Times">
          <View>
            {(["morningDigestTime", "dailyLogReminderTime"] as const).map((key, index) => (
              <RuleRow
                key={key}
                s={s}
                isFirst={index === 0}
                label={TIME_RULES[key].title}
                value={clock(timeValue(rules, key))}
                note={TIME_RULES[key].note}
                onPress={edit(key)}
              />
            ))}
            <RuleRow
              s={s}
              label="Time zone"
              value={zone}
              note="The times above are in this zone. Deadlines and daily logs are counted in GMT."
            />
          </View>
        </Panel>

        <Panel s={s} title="Deadline extensions">
          <RuleRow
            s={s}
            isFirst
            label="Late window"
            value={hoursLabel(lateHours)}
            note={`An approved extension counts as late if it was asked for less than ${hoursLabel(lateHours)} before the deadline, or isn't a scope change.`}
            onPress={edit("lateWindow")}
          />
        </Panel>

        <Text maxFontSizeMultiplier={1.4} style={{ ...muted, paddingHorizontal: 4 }}>
          {isAdmin
            ? "Changes apply to everyone straight away, and each one is kept in the activity log."
            : "Only admins can change team rules. Ask one if something needs to change."}
        </Text>
      </View>

      {team.overlay}
    </DetailPage>
  );
}
