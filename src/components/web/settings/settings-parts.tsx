import { Ionicons } from "@expo/vector-icons";
import {
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type JSX,
  type ReactNode,
} from "react";
import { Pressable, Text, View } from "react-native";

import { fonts, type PageColors } from "@/components/ui/theme";

import { useHoverLift, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { webType } from "../web-theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** A Settings card: the page's panel, rounded like the phone's. */
export function SettingsCard({
  c,
  children,
  lift = false,
  span = false,
}: {
  c: PageColors;
  children: ReactNode;
  /** Rises a little while the pointer is over it (cards that hold an action). */
  lift?: boolean;
  /** Takes the whole row of a two-column grid. */
  span?: boolean;
}): JSX.Element {
  const [hovered, setHovered] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);
  useHoverLift(card, lift && hovered, {
    y: -3,
    shadow: { rest: "0px 0px 0px rgba(0,0,0,0)", lifted: "0px 14px 28px rgba(0,0,0,0.14)" },
  });
  return (
    <View
      ref={card}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={{
        ...(span ? { width: "100%" } : { flexGrow: 1, flexBasis: 0, minWidth: 280 }),
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 20,
        gap: 10,
      }}
    >
      {children}
    </View>
  );
}

/** Cards two to a row, wrapping to one when there isn't room. */
export function CardRow({ children }: { children: ReactNode }): JSX.Element {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>{children}</View>;
}

/** The outlined "Change" pill on a rule (admins): it opens the rule's sheet. */
export function ChangeButton({
  c,
  label = "Change",
  icon = "time-outline",
  spoken,
  onPress,
}: {
  c: PageColors;
  label?: string;
  icon?: IconName;
  /** What a screen reader hears ("Change the morning digest's time"). */
  spoken: string;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const [first] = useState(c.hairline);
  useTweenTo(button, { borderColor: hovered || focused ? c.text : c.hairline }, 0.25);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: first,
        backgroundColor: c.page,
        paddingHorizontal: 14,
        paddingVertical: 7,
      }}
    >
      <Ionicons name={icon} size={14} color={c.text} />
      <Text style={{ ...webType.small, fontWeight: "600", color: c.text }}>{label}</Text>
    </Pressable>
  );
}

/** A quiet note with an icon: how something works. */
export function InfoNote({
  c,
  icon,
  children,
}: {
  c: PageColors;
  icon: IconName;
  children: ReactNode;
}): JSX.Element {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: c.panel,
        padding: 18,
      }}
    >
      <Ionicons name={icon} size={20} color={c.muted} style={{ marginTop: 1 }} />
      <Text style={{ ...webType.body, flex: 1, color: c.muted }}>{children}</Text>
    </View>
  );
}

/** A big value: a time, a window, a zone. */
export function BigValue({
  c,
  value,
  size = 44,
}: {
  c: PageColors;
  value: string;
  size?: number;
}): JSX.Element {
  return (
    <Text
      style={{
        fontFamily: fonts.extraBold,
        fontSize: size,
        lineHeight: size * 1.1,
        letterSpacing: -size * 0.034,
        color: c.text,
      }}
    >
      {value}
    </Text>
  );
}

/** The small capitals over a rule: its name with an icon. */
export function RuleLabel({
  c,
  icon,
  label,
}: {
  c: PageColors;
  icon: IconName;
  label: string;
}): JSX.Element {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Ionicons name={icon} size={14} color={c.muted} />
      <Text
        accessibilityRole="header"
        aria-level={3}
        style={{
          ...webType.tiny,
          fontWeight: "600",
          letterSpacing: 0.6,
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
