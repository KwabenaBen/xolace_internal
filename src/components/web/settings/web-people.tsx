import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { ActivityIndicator, Pressable, Text, useWindowDimensions, View } from "react-native";

import { shortDay } from "@convex/lib/dates";

import { Avatar, pastelFor } from "@/components/people/avatar";
import {
  inviteLines,
  usePeoplePage,
  type PendingInvite,
  type TeamPerson,
} from "@/components/people/use-people-page";
import { symbols } from "@/components/ui/sym";
import { colors, fonts, usePageColors, type PageColors } from "@/components/ui/theme";

import { useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

import { SectionHeading, settingsContentWidth, WebSettingsFrame } from "./settings-frame";
import { InfoNote } from "./settings-parts";

const GAP = 14;
const TILE_MIN = 170;
const SHADOW = { rest: "0px 0px 0px rgba(0,0,0,0)", lifted: "0px 16px 30px rgba(0,0,0,0.16)" };

/**
 * People on a computer, after the phone's "Select experts" grid: the team as cards (a big pastel
 * avatar, the violet Admin badge, name and title) that lift on hover; clicking one opens the
 * phone's editorial person card (a dialog here) with an admin's actions. Admins also invite
 * people and see the invites waiting to be used as tickets (each opens its code, a new code, or
 * revoke); anyone deactivated is listed last. Everything runs on usePeoplePage, like the phone's.
 */
export function WebPeople(): JSX.Element {
  const c = usePageColors();
  const page = usePeoplePage();
  const { width } = useWindowDimensions();
  const { me, isAdmin, now, active, deactivated, activeAdmins, pending } = page;
  // The grid's columns from the window's width (never measured: see CLAUDE.md's website layout).
  const content = settingsContentWidth(width);
  const columns = Math.max(2, Math.floor((content + GAP) / (TILE_MIN + GAP)));

  return (
    <WebSettingsFrame section="people">
      <SectionHeading
        c={c}
        title="People"
        line={
          page.loaded
            ? `${active.length} on the team · ${activeAdmins} ${activeAdmins === 1 ? "admin" : "admins"}`
            : undefined
        }
        action={isAdmin ? <InviteButton c={c} onPress={page.invite} /> : undefined}
      />
      {!page.loaded ? (
        <ActivityIndicator color={c.text} style={{ paddingVertical: 80 }} />
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              rowGap: GAP,
              marginHorizontal: -GAP / 2,
            }}
          >
            {active.map((person) => (
              <View
                key={person._id}
                style={{ width: `${100 / columns}%`, paddingHorizontal: GAP / 2 }}
              >
                <PersonTile
                  c={c}
                  person={person}
                  isYou={person._id === me._id}
                  isReviewer={person._id === page.reviewerId}
                  facts={page.factsOf(person)}
                  onPress={() => page.showPerson(person._id)}
                />
              </View>
            ))}
          </View>

          {isAdmin ? (
            <View style={{ gap: 10 }}>
              <ListHeading c={c} title="Waiting to join" count={pending.length} />
              {!page.invitesLoaded ? (
                <ActivityIndicator color={c.text} style={{ paddingVertical: 20 }} />
              ) : pending.length === 0 ? (
                <Text style={{ ...webType.body, color: c.muted }}>
                  Nobody yet. Invite someone; they join with the code you send them.
                </Text>
              ) : (
                pending.map((invite) => (
                  <InviteTicket
                    key={invite._id}
                    c={c}
                    invite={invite}
                    now={now}
                    onPress={() => page.showInvite(invite)}
                  />
                ))
              )}
            </View>
          ) : null}

          {deactivated.length > 0 ? (
            <View style={{ gap: 10 }}>
              <ListHeading c={c} title="Deactivated" count={deactivated.length} />
              {deactivated.map((person) => (
                <DeactivatedTicket
                  key={person._id}
                  c={c}
                  person={person}
                  facts={page.factsOf(person)}
                  onPress={() => page.showPerson(person._id)}
                />
              ))}
            </View>
          ) : null}

          <InfoNote c={c} icon="people-outline">
            {isAdmin
              ? "Click someone for their card: their daily logs, a password reset code, their role, or to deactivate them. Admins plan and approve work; members work on tasks and propose new ones."
              : "Click someone for their card and their daily logs. Only admins can invite people or change roles."}
          </InfoNote>
        </>
      )}
      {page.overlays}
    </WebSettingsFrame>
  );
}

function ListHeading({ c, title, count }: { c: PageColors; title: string; count: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 }}>
      <Text
        accessibilityRole="header"
        aria-level={3}
        style={{ fontFamily: fonts.extraBold, fontSize: 18, letterSpacing: -0.3, color: c.text }}
      >
        {title}
      </Text>
      <Text style={{ ...webType.small, color: c.muted }}>{count}</Text>
    </View>
  );
}

/** One teammate: the phone's round pastel avatar as a card that lifts and tilts on hover. */
function PersonTile({
  c,
  person,
  isYou,
  isReviewer,
  facts,
  onPress,
}: {
  c: PageColors;
  person: TeamPerson;
  isYou: boolean;
  isReviewer: boolean;
  facts: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = hovered || focused;
  const tile = useRef<ComponentRef<typeof Pressable>>(null);
  const [firstBorder] = useState(c.hairline);
  useHoverLift(tile, active, { y: -5, rotate: -0.8, shadow: SHADOW });
  useTweenTo(tile, { borderColor: active ? c.text : c.hairline }, 0.25);
  const first = person.name.trim().split(/\s+/)[0] ?? person.name;
  return (
    <Pressable
      ref={tile}
      accessibilityRole="button"
      accessibilityLabel={`${person.name}${isYou ? " (you)" : ""}, ${facts}. Opens their card.`}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        alignItems: "center",
        gap: 6,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: firstBorder,
        backgroundColor: c.panel,
        paddingTop: 20,
        paddingHorizontal: 12,
        paddingBottom: 16,
      }}
    >
      <View>
        <Avatar size={76} fill={pastelFor(person._id)} name={person.name} />
        {person.role === "admin" ? (
          <View
            style={{
              position: "absolute",
              bottom: -8,
              alignSelf: "center",
              borderRadius: 999,
              backgroundColor: colors.violet,
              paddingHorizontal: 8,
              paddingVertical: 2,
            }}
          >
            <Text style={{ ...webType.tiny, fontSize: 10, fontWeight: "700", color: colors.white }}>
              Admin
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{ marginTop: 10, fontFamily: fonts.bold, fontSize: 15, color: c.text }}
      >
        {first}
      </Text>
      <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted, textAlign: "center" }}>
        {person.title}
        {isYou ? " · you" : ""}
      </Text>
      {isReviewer ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
          <Ionicons name="shield-checkmark" size={12} color={c.muted} />
          <Text style={{ ...webType.tiny, color: c.muted }}>Task reviewer</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** An invite waiting to be used, as a ticket: its email, role, code status. Opens its sheet. */
function InviteTicket({
  c,
  invite,
  now,
  onPress,
}: {
  c: PageColors;
  invite: PendingInvite;
  now: number;
  onPress: () => void;
}): JSX.Element {
  const { live, line, aside, label } = inviteLines(invite, now);
  return (
    <Ticket
      c={c}
      label={`${label} Opens the invite: its code, a new one, or revoke.`}
      onPress={onPress}
      avatar={<Avatar size={40} fill={pastelFor(invite._id)} symbol={symbols.invite} />}
      title={invite.email}
      line={`${invite.title} · invited ${shortDay(invite._creationTime, now)}`}
      status={line}
      statusDot={live ? colors.green : colors.yellow}
      aside={aside}
    />
  );
}

function DeactivatedTicket({
  c,
  person,
  facts,
  onPress,
}: {
  c: PageColors;
  person: TeamPerson;
  facts: string;
  onPress: () => void;
}): JSX.Element {
  return (
    <Ticket
      c={c}
      label={`${person.name}, ${facts}. Opens their card.`}
      onPress={onPress}
      avatar={<Avatar size={40} fill={pastelFor(person._id)} name={person.name} dim />}
      title={person.name}
      line={person.title}
      status="Signed out"
      statusDot={c.muted}
    />
  );
}

/** A row on the page's panel: an avatar, two lines, a status with its dot, and Manage. */
function Ticket({
  c,
  label,
  onPress,
  avatar,
  title,
  line,
  status,
  statusDot,
  aside,
}: {
  c: PageColors;
  label: string;
  onPress: () => void;
  avatar: JSX.Element;
  title: string;
  line: string;
  status: string;
  statusDot: string;
  aside?: string;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const manage = useRef<ComponentRef<typeof View>>(null);
  const [first] = useState(() => ({ fill: c.panel, border: c.hairline }));
  useTweenTo(row, { backgroundColor: lit ? c.panelRaised : c.panel }, 0.25);
  useTweenTo(manage, { borderColor: lit ? c.text : c.hairline }, 0.25);
  return (
    <Pressable
      ref={row}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: first.border,
        backgroundColor: first.fill,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      {avatar}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "700", color: c.text }}>
          {title}
        </Text>
        <Text numberOfLines={1} style={{ ...webType.tiny, color: c.muted }}>
          {line}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: statusDot }} />
          <Text style={{ ...webType.tiny, fontWeight: "600", color: c.text }}>{status}</Text>
        </View>
        {aside !== undefined ? (
          <Text style={{ ...webType.tiny, color: c.muted }}>{aside}</Text>
        ) : null}
      </View>
      <View
        ref={manage}
        aria-hidden
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: first.border,
          paddingHorizontal: 12,
          paddingVertical: 6,
        }}
      >
        <Text style={{ ...webType.tiny, fontWeight: "600", color: c.text }}>Manage</Text>
        <Ionicons name="chevron-forward" size={12} color={c.text} />
      </View>
    </Pressable>
  );
}

function InviteButton({ c, onPress }: { c: PageColors; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  useHoverLift(button, hovered || focused, { y: -2 });
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel="Invite someone"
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
        paddingHorizontal: 18,
        paddingVertical: 10,
      }}
    >
      <Ionicons name="add" size={18} color={c.accentText} />
      <Text style={{ ...webType.body, fontWeight: "700", color: c.accentText }}>
        Invite someone
      </Text>
    </Pressable>
  );
}
