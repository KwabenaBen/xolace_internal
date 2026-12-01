import type { FunctionReturnType } from "convex/server";
import { useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import type { api } from "@convex/_generated/api";

import { Avatar, pastelFor } from "@/components/people/avatar";
import { colors, fonts, type PageColors } from "@/components/ui/theme";

import { useTweenTo } from "../motion";
import { TextLink } from "../my-tasks/assigned-list";
import { SlidingTabs } from "../page";
import { useHover } from "../use-hover";
import { sticky, webType } from "../web-theme";

import { HERE_MS, lastActiveSpoken, lastActiveWords, loadParts, type Load } from "./activity-data";

export type Person = FunctionReturnType<typeof api.users.list>[number];
export type Scope = "all" | "me";

/** The column's width beside the feed. */
export const PEOPLE_WIDTH = 300;

const SCOPE_TABS: { value: Scope; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "me", label: "About me" },
];

type Shared = {
  c: PageColors;
  people: Person[];
  loads: Map<string, Load>;
  total: Load;
  lastActive: Map<string, number>;
  now: number;
  meId: string;
  actorId: string | undefined;
  onActor: (id: string | undefined) => void;
  scope: Scope;
  onScope: (scope: Scope) => void;
};

/**
 * Whose activity, after the Tasktally pin's member column: its "Member | Keywords" switch is
 * Everything | About me, its list with checkboxes and counts is one choice of person (or
 * everyone), each with what's in their hands now and when they last changed something (a green
 * dot: in the last 15 minutes). It stays in view as the feed scrolls.
 */
export function PeopleColumn(props: Shared): JSX.Element {
  const { c, people, actorId, onActor, scope, onScope } = props;
  const chosen = people.find((p) => p._id === actorId);
  return (
    <View
      style={{
        width: PEOPLE_WIDTH,
        alignSelf: "flex-start",
        ...sticky(18),
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        paddingTop: 12,
        paddingHorizontal: 10,
        paddingBottom: 12,
        gap: 12,
      }}
    >
      <SlidingTabs<Scope>
        stretch
        label="Which changes"
        value={scope}
        onChange={onScope}
        tabs={SCOPE_TABS}
      />
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          paddingHorizontal: 8,
        }}
      >
        <Text
          accessibilityRole="header"
          aria-level={2}
          style={{ fontFamily: fonts.extraBold, fontSize: 17, letterSpacing: -0.3, color: c.text }}
        >
          People
        </Text>
        <Text
          style={{
            ...webType.tiny,
            fontWeight: "600",
            letterSpacing: 0.6,
            textTransform: "uppercase",
            color: c.muted,
          }}
        >
          Last active
        </Text>
      </View>
      <View accessibilityRole="radiogroup" aria-label="Whose activity" style={{ gap: 2 }}>
        <PersonRow {...props} person={null} />
        {people.map((person) => (
          <PersonRow key={person._id} {...props} person={person} />
        ))}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          borderTopWidth: 1,
          borderTopColor: c.hairline,
          paddingTop: 10,
          marginHorizontal: 8,
          minHeight: 30,
        }}
      >
        <Text style={{ ...webType.tiny, color: c.muted }}>
          {chosen === undefined ? "Showing everyone" : `Showing ${firstName(chosen.name)} only`}
        </Text>
        {chosen !== undefined ? (
          <TextLink label="Show everyone" role="button" onPress={() => onActor(undefined)} />
        ) : null}
      </View>
    </View>
  );
}

/** "Kofi" from "Kofi Mensah". */
export function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

/** One choice in the column: a radio, the avatar, what's in their hands, when they last acted. */
function PersonRow({
  c,
  person,
  people,
  loads,
  total,
  lastActive,
  now,
  meId,
  actorId,
  onActor,
}: Shared & { person: Person | null }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const selected = person === null ? actorId === undefined : actorId === person._id;
  const row = useRef<ComponentRef<typeof Pressable>>(null);
  const radio = useRef<ComponentRef<typeof View>>(null);
  const pip = useRef<ComponentRef<typeof View>>(null);
  // GSAP's once on screen; React only gives the first ones.
  const [first] = useState(() => ({
    fill: selected ? c.page : c.panel,
    border: selected ? c.hairline : c.panel,
    ring: selected ? c.accent : c.muted,
    radio: selected ? c.accent : c.panel,
    pip: selected ? 1 : 0,
  }));
  useTweenTo(row, {
    backgroundColor: selected ? c.page : lit ? c.panelRaised : c.panel,
    borderColor: selected ? c.hairline : lit ? c.panelRaised : c.panel,
  });
  useTweenTo(radio, {
    borderColor: selected ? c.accent : lit ? c.text : c.muted,
    backgroundColor: selected ? c.accent : c.panel,
  });
  useTweenTo(pip, { opacity: selected ? 1 : 0, scale: selected ? 1 : 0.4 }, 0.25);

  const load = person === null ? total : loads.get(person._id);
  const parts = loadParts(load);
  const at = person === null ? undefined : lastActive.get(person._id);
  const latest = person === null ? Math.max(0, ...lastActive.values()) : (at ?? 0);
  const when =
    person !== null && person._id === meId ? "you" : latest > 0 ? lastActiveWords(latest, now) : "";
  const here = person !== null && at !== undefined && now - at < HERE_MS;
  const name = person === null ? "Everyone" : person.name;
  const loadWords = parts.length > 0 ? parts.map((p) => p.words).join(", ") : "Nothing in progress";

  return (
    <Pressable
      ref={row}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={`${name}. ${loadWords}.${when === "" || when === "you" ? "" : ` ${capitalise(lastActiveSpoken(latest, now))}.`}${here ? " Active now." : ""}`}
      onPress={() => onActor(person === null ? undefined : person._id)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 8,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: first.border,
        backgroundColor: first.fill,
      }}
    >
      <View
        ref={radio}
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          borderWidth: 1.5,
          borderColor: first.ring,
          backgroundColor: first.radio,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          ref={pip}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: c.accentText,
            opacity: first.pip,
          }}
        />
      </View>
      {person === null ? (
        <View style={{ flexDirection: "row", paddingLeft: 7 }}>
          {people.slice(0, 4).map((p) => (
            <View
              key={p._id}
              style={{ marginLeft: -7, borderRadius: 999, borderWidth: 2, borderColor: c.panel }}
            >
              <Avatar size={20} fill={pastelFor(p._id)} name={p.name} />
            </View>
          ))}
        </View>
      ) : (
        <View>
          <Avatar size={30} fill={pastelFor(person._id)} name={person.name} />
          {here ? <HereDot c={c} /> : null}
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1} style={{ ...webType.body, fontWeight: "600", color: c.text }}>
          {name}
        </Text>
        {parts.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10 }}>
            {parts.map((part) => (
              <View key={part.words} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: part.dot }} />
                <Text style={{ ...webType.tiny, color: c.muted }}>{part.words}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={{ ...webType.tiny, color: c.muted }}>Nothing in progress</Text>
        )}
      </View>
      <Text style={{ ...webType.tiny, fontWeight: "600", color: c.muted }}>{when}</Text>
    </Pressable>
  );
}

/** Active in the last 15 minutes. */
function HereDot({ c }: { c: PageColors }): JSX.Element {
  return (
    <View
      style={{
        position: "absolute",
        right: -1,
        bottom: -1,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: colors.green,
        borderWidth: 2,
        borderColor: c.panel,
      }}
    />
  );
}

/**
 * The narrow window's version (under 1180 px): the switch, then everyone and each person as a
 * row of chips that scrolls sideways.
 */
export function PeopleChips(props: Shared): JSX.Element {
  const { people, scope, onScope, lastActive, now } = props;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <SlidingTabs<Scope>
        label="Which changes"
        value={scope}
        onChange={onScope}
        tabs={SCOPE_TABS}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        aria-label="Whose activity"
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 8 }}
      >
        <Chip {...props} person={null} here={false} />
        {people.map((person) => {
          const at = lastActive.get(person._id);
          return (
            <Chip
              key={person._id}
              {...props}
              person={person}
              here={at !== undefined && now - at < HERE_MS}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

function Chip({
  c,
  person,
  here,
  actorId,
  onActor,
}: Shared & { person: Person | null; here: boolean }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const selected = person === null ? actorId === undefined : actorId === person._id;
  const chip = useRef<ComponentRef<typeof Pressable>>(null);
  const words = useRef<ComponentRef<typeof Text>>(null);
  const [first] = useState(() => ({
    fill: selected ? c.accent : c.panel,
    border: selected ? c.accent : c.hairline,
    ink: selected ? c.accentText : c.text,
  }));
  useTweenTo(chip, {
    backgroundColor: selected ? c.accent : c.panel,
    borderColor: selected ? c.accent : lit ? c.text : c.hairline,
  });
  useTweenTo(words, { color: selected ? c.accentText : c.text });
  const name = person === null ? "Everyone" : firstName(person.name);
  return (
    <Pressable
      ref={chip}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={person === null ? "Everyone" : person.name}
      onPress={() => onActor(person === null ? undefined : person._id)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        height: 40,
        paddingLeft: person === null ? 16 : 4,
        paddingRight: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: first.border,
        backgroundColor: first.fill,
      }}
    >
      {person !== null ? (
        <View>
          <Avatar size={32} fill={pastelFor(person._id)} name={person.name} />
          {here ? <HereDot c={c} /> : null}
        </View>
      ) : null}
      <Text ref={words} style={{ ...webType.small, fontWeight: "700", color: first.ink }}>
        {name}
      </Text>
    </Pressable>
  );
}

function capitalise(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
