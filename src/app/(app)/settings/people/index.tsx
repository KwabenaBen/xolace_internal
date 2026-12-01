import type { JSX } from "react";
import { Text, View } from "react-native";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { ListRow } from "@/components/people/list-row";
import { TeamGrid } from "@/components/people/team-grid";
import { inviteLines, usePeoplePage } from "@/components/people/use-people-page";
import { DetailPage, PageLoading, useGoBack, usePageSize } from "@/components/ui/detail-page";
import { PageHeader, RoundButton } from "@/components/ui/page-header";
import { SectionTitle } from "@/components/ui/panel";
import { symbols } from "@/components/ui/sym";
import { colors, fonts, usePageColors } from "@/components/ui/theme";
import { WebPeople } from "@/components/web/settings/web-people";
import { useIsDesktop } from "@/lib/use-desktop";

/**
 * Settings → People. On a wide browser window it's the website's page (WebPeople, in the
 * Settings frame); otherwise the phone's, below. Both run on usePeoplePage.
 */
export default function PeopleScreen(): JSX.Element {
  return useIsDesktop() ? <WebPeople /> : <PhonePeople />;
}

/**
 * The phone's People, after the "Select experts" reference: the team as a grid of round avatars,
 * then the invites waiting to be used and anyone deactivated, as rows. Everyone sees the team.
 * Admins also invite people (the round + button; each invite comes with a one-time code to send),
 * and tap a person or an invite for its actions.
 */
function PhonePeople(): JSX.Element {
  const page = usePeoplePage();
  const { me, isAdmin, now, active, deactivated, activeAdmins, pending } = page;
  const goBack = useGoBack();
  const { s, content } = usePageSize();
  const c = usePageColors();

  const invite = isAdmin ? (
    <RoundButton symbol={symbols.add} label="Invite someone" onPress={page.invite} s={s} />
  ) : undefined;

  if (!page.loaded) {
    return (
      <DetailPage title="People" content={content}>
        <View style={{ gap: 22 * s }}>
          <PageHeader s={s} title="People" onBack={goBack} action={invite} />
          <PageLoading />
        </View>
      </DetailPage>
    );
  }

  const muted = { fontFamily: fonts.medium, fontSize: 14 * s, lineHeight: 20 * s, color: c.muted };

  return (
    <DetailPage title="People" content={content}>
      <View style={{ gap: 22 * s }}>
        <PageHeader
          s={s}
          title="People"
          subtitle={`${active.length} on the team · ${activeAdmins} ${activeAdmins === 1 ? "admin" : "admins"}`}
          onBack={goBack}
          action={invite}
        />
        <TeamGrid
          s={s}
          width={content}
          title="The team"
          people={active.map((person) => {
            const isYou = person._id === me._id;
            return {
              id: person._id,
              name: person.name,
              title: person.title,
              isAdmin: person.role === "admin",
              isYou,
              label: `${person.name}${isYou ? " (you)" : ""}, ${page.factsOf(person)}`,
              onPress: () => page.showPerson(person._id),
            };
          })}
        />

        {isAdmin ? (
          <View style={{ gap: 12 * s }}>
            <SectionTitle s={s} title="Waiting to join" count={pending.length} />
            {!page.invitesLoaded ? (
              <PageLoading />
            ) : pending.length === 0 ? (
              <Text style={{ ...muted, paddingHorizontal: 4 }}>
                Nobody yet. Tap + to invite someone; they join with the code you send them.
              </Text>
            ) : (
              pending.map((inv) => {
                const { live, line, aside, label } = inviteLines(inv, now);
                return (
                  <ListRow
                    key={inv._id}
                    s={s}
                    avatar={
                      <Avatar size={46 * s} fill={pastelFor(inv._id)} symbol={symbols.invite} />
                    }
                    title={inv.email}
                    line={line}
                    aside={aside}
                    dot={live ? undefined : colors.yellow}
                    label={label}
                    hint="Share the code, make a new one, or revoke the invite"
                    onPress={() => page.showInvite(inv)}
                  />
                );
              })
            )}
          </View>
        ) : null}

        {deactivated.length > 0 ? (
          <View style={{ gap: 12 * s }}>
            <SectionTitle s={s} title="Deactivated" count={deactivated.length} />
            {deactivated.map((person) => (
              <ListRow
                key={person._id}
                s={s}
                avatar={
                  <Avatar size={46 * s} fill={pastelFor(person._id)} name={person.name} dim />
                }
                title={person.name}
                line={person.title}
                aside="Signed out"
                label={`${person.name}, ${page.factsOf(person)}`}
                hint="Opens their card"
                onPress={() => page.showPerson(person._id)}
              />
            ))}
          </View>
        ) : null}

        <Text style={{ ...muted, paddingHorizontal: 4 }}>
          {isAdmin
            ? "Tap someone for their card, and to change their role or deactivate them. Admins plan and approve work; members work on tasks and propose new ones."
            : "Tap someone for their card. Only admins can invite people or change roles."}
        </Text>
      </View>
      {page.overlays}
    </DetailPage>
  );
}
