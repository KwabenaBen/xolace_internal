import { Ionicons } from "@expo/vector-icons";
import {
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type JSX,
  type ReactNode,
} from "react";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { usePageColors } from "@/components/ui/theme";

import { usePressScale, useTweenTo } from "../motion";
import { useHover } from "../use-hover";
import { pressOnEnter, webType } from "../web-theme";

/** The parts the person page's cards share: the card, its title row, a round icon button. */

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** A rounded panel in the theme, after the Crextio pin's soft cards. */
export function PanelCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View
      style={[
        {
          borderRadius: 26,
          borderWidth: 1,
          borderColor: c.hairline,
          backgroundColor: c.panel,
          padding: 18,
          gap: 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A card's title (a level-2 heading) with a quieter note beside it, and an optional button. */
export function CardTitle({
  title,
  detail,
  color,
  mutedColor,
  action,
}: {
  title: string;
  detail?: string;
  /** For a card that isn't on the theme's panel (the dark checklist). */
  color?: string;
  mutedColor?: string;
  action?: ReactNode;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        minHeight: 34,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexShrink: 1 }}>
        <Text
          accessibilityRole="header"
          aria-level={2}
          numberOfLines={1}
          style={{ ...webType.body, fontSize: 17, fontWeight: "600", color: color ?? c.text }}
        >
          {title}
        </Text>
        {detail !== undefined ? (
          <Text numberOfLines={1} style={{ ...webType.small, color: mutedColor ?? c.muted }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

/**
 * The Crextio pin's round button: an outlined circle that fills with the text colour on hover or
 * focus (eased), its arrow turning from ↗ to →. `link` for one that opens a page.
 */
export function RoundButton({
  icon,
  label,
  onPress,
  link = false,
  turn = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  link?: boolean;
  /** Draws the icon turned up 45° (an arrow pointing up and out), level on hover. */
  turn?: boolean;
  disabled?: boolean;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const active = (hovered || focused) && !disabled;
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const glyph = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(button);
  // GSAP owns the fill and the turn from the first render; React only gives their start.
  const [restFill] = useState(c.page);
  useTweenTo(button, { backgroundColor: active ? c.text : c.page }, 0.2);
  useTweenTo(glyph, { rotation: turn && !active ? -45 : 0 }, 0.25);

  return (
    <Pressable
      ref={button}
      accessibilityRole={link ? "link" : "button"}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      {...(link && !disabled ? pressOnEnter(onPress) : {})}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...press}
      {...hover}
      style={{
        width: 34,
        height: 34,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: restFill,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <View ref={glyph} style={{ transform: [{ rotate: turn ? "-45deg" : "0deg" }] }}>
        <Ionicons name={icon} size={16} color={active ? c.page : c.text} />
      </View>
    </Pressable>
  );
}
