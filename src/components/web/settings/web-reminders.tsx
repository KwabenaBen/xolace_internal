import type { JSX } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { clock, TIME_RULES, timeValue, type TimeKey } from "@/components/team-rules/rules";
import { useTeamRules } from "@/components/team-rules/use-team-rules";
import { fonts, usePageColors } from "@/components/ui/theme";

import { webType } from "../web-theme";

import { IconTile, SectionHeading, WebSettingsFrame } from "./settings-frame";
import { BigValue, CardRow, ChangeButton, InfoNote, SettingsCard } from "./settings-parts";

const TIMES: { key: TimeKey; icon: "bell" | "moon-waning-crescent"; tile: string }[] = [
  { key: "morningDigestTime", icon: "bell", tile: "rgb(245,110,94)" },
  { key: "dailyLogReminderTime", icon: "moon-waning-crescent", tile: "rgb(115,102,237)" },
];

/**
 * The Settings tab on a computer: Reminders. The morning digest and the daily log reminder as
 * two big time cards (the Clay Relight rows' bell and crescent); admins change each in the same
 * whole-hour sheet as on the phone. A note says where pushes go.
 */
export function WebReminders(): JSX.Element {
  const c = usePageColors();
  const team = useTeamRules();
  return (
    <WebSettingsFrame section="reminders">
      <SectionHeading
        c={c}
        title="Reminders"
        line="When Cadence nudges the team. Whole hours, in the team's time zone."
      />
      {!team.loaded ? (
        <ActivityIndicator color={c.text} style={{ paddingVertical: 80 }} />
      ) : (
        <>
          <CardRow>
            {TIMES.map(({ key, icon, tile }) => {
              const value = clock(timeValue(team.rules, key));
              const change = team.edit(key);
              return (
                <SettingsCard key={key} c={c} lift={change !== undefined}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <IconTile icon={icon} tile={tile} />
                    <Text
                      accessibilityRole="header"
                      aria-level={3}
                      style={{ fontFamily: fonts.bold, fontSize: 15, color: c.text }}
                    >
                      {TIME_RULES[key].title}
                    </Text>
                  </View>
                  <BigValue c={c} value={value} />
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
          <InfoNote c={c} icon="phone-portrait-outline">
            Pushes come to the Cadence app on your phone. On a computer, the sidebar&apos;s Activity
            count and My Tasks show what&apos;s waiting on you.
            {team.isAdmin ? "" : " Admins set these times, the same for everyone."}
          </InfoNote>
          <Text style={{ ...webType.tiny, color: c.muted }}>Time zone: {team.zone}</Text>
        </>
      )}
      {team.overlay}
    </WebSettingsFrame>
  );
}
