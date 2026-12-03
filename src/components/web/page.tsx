import { Ionicons } from "@expo/vector-icons";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type JSX,
  type ReactNode,
} from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { usePageColors } from "@/components/ui/theme";

import { usePressScale, useTweenTo } from "./motion";
import { useHover } from "./use-hover";
import { pressOnEnter, webType } from "./web-theme";

/** The website's pages: as wide as the Board, centred past that. */
export const WEB_PAGE_MAX_WIDTH = 1280;

type TabIcon = ComponentProps<typeof Ionicons>["name"];
/** An underline tab's bar is this much narrower than the tab on each side. */
const UNDERLINE_INSET = 8;
/** A tab's icon while it's neither chosen nor hovered (its words go to the muted colour). */
const ICON_DIM = 0.55;

/** A website page: scrolls, centres its content up to the Board's width, the Board's margins. */
export function WebPage({ children }: { children: ReactNode }): JSX.Element {
  const c = usePageColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentContainerStyle={{ paddingHorizontal: 36, paddingTop: 22, paddingBottom: 56 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: "100%", maxWidth: WEB_PAGE_MAX_WIDTH, alignSelf: "center", gap: 24 }}>
        {children}
      </View>
    </ScrollView>
  );
}

/** "Board › Feature": where you are, the earlier steps as links (underlined on hover). */
export function Breadcrumb({
  trail,
  current,
}: {
  trail: { label: string; onPress: () => void }[];
  current: string;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View
      accessibilityRole="navigation"
      aria-label="Breadcrumb"
      style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}
    >
      {trail.map((step) => (
        <View key={step.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CrumbLink label={step.label} onPress={step.onPress} />
          <Ionicons name="chevron-forward" size={13} color={c.muted} />
        </View>
      ))}
      <Text
        numberOfLines={1}
        aria-current="page"
        style={{ ...webType.small, fontWeight: "600", color: c.text, flexShrink: 1 }}
      >
        {current}
      </Text>
    </View>
  );
}

function CrumbLink({ label, onPress }: { label: string; onPress: () => void }): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      // A link-role Pressable is a <div>: Enter needs this to open it.
      {...pressOnEnter(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={6}
    >
      <Text
        style={{
          ...webType.small,
          color: lit ? c.text : c.muted,
          textDecorationLine: lit ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * A page's action: "primary" is the theme's solid pill (black, or off-white in dark mode),
 * "secondary" an outline. A wash fades in on hover; it sinks a little when pressed.
 */
export function ActionButton({
  label,
  icon,
  variant = "primary",
  onPress,
}: {
  label: string;
  icon?: IconName;
  variant?: "primary" | "secondary";
  onPress: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const wash = useRef<ComponentRef<typeof View>>(null);
  const press = usePressScale(button);
  useTweenTo(wash, { opacity: hovered ? 1 : 0 }, 0.2);
  const primary = variant === "primary";
  const ink = primary ? c.accentText : c.text;

  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      onPress={onPress}
      {...press}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        paddingHorizontal: 18,
        paddingVertical: 10,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: primary ? c.accent : c.hairline,
        backgroundColor: primary ? c.accent : "transparent",
      }}
    >
      <View
        ref={wash}
        style={[
          StyleSheet.absoluteFill,
          { opacity: 0, backgroundColor: primary ? "rgba(127,127,127,0.22)" : c.panelRaised },
        ]}
      />
      {icon !== undefined ? <Ionicons name={icon} size={17} color={ink} /> : null}
      <Text style={{ ...webType.body, fontWeight: "700", color: ink }}>{label}</Text>
    </Pressable>
  );
}

type TabBox = { x: number; y: number; width: number; height: number };

function sameBox(a: TabBox | undefined, b: TabBox): boolean {
  return (
    a !== undefined && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
  );
}

/**
 * Tabs whose highlight slides under the chosen one (GSAP, from wherever it is). Each tab shows a
 * count. `segmented` (the default) sits the tabs in one outlined capsule (`stretch` fills the row,
 * the tabs sharing it); `pills` makes each tab its own outlined pill (they wrap onto a second line
 * when the row runs out), after the VOXIE reference's filter chips, with the highlight sliding
 * between them; `underline` is a row of words, each with an icon, and a bar that slides under the
 * chosen one (the Tasktally reference's tabs). Arrow keys aren't needed: each tab is its own
 * button in the Tab order.
 *
 * Where each tab sits is read from the page after every render, after a window resize and when a
 * tab changes size: a tab can move without changing size (a tab appearing before it, a count
 * gaining a digit, the row wrapping differently), which no layout event reports.
 */
export function SlidingTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  variant = "segmented",
  stretch = false,
}: {
  /** Each tab's words, count, (pills) a coloured dot before the words, (underline) an icon. */
  tabs: { value: T; label: string; count?: number; dot?: string; icon?: TabIcon }[];
  value: T;
  onChange: (value: T) => void;
  /** What the tabs choose, for screen readers. */
  label: string;
  variant?: "segmented" | "pills" | "underline";
  /** Segmented only: fill the row, the tabs sharing it equally. */
  stretch?: boolean;
}): JSX.Element {
  const c = usePageColors();
  const pills = variant === "pills";
  const underline = variant === "underline";
  // Re-render (and so re-measure) when the window changes size: the pills may wrap differently.
  useWindowDimensions();
  const [boxes, setBoxes] = useState<Record<string, TabBox>>({});
  const elements = useRef(new Map<string, HTMLElement>());
  const highlight = useRef<ComponentRef<typeof View>>(null);

  const measure = () => {
    setBoxes((prev) => {
      let next = prev;
      for (const [key, el] of elements.current) {
        const box = {
          x: el.offsetLeft,
          y: el.offsetTop,
          width: el.offsetWidth,
          height: el.offsetHeight,
        };
        if (!sameBox(next[key], box)) next = { ...next, [key]: box };
      }
      return next;
    });
  };
  // After every render, once the browser has laid the page out (so reading the tabs' places costs
  // nothing extra); unchanged boxes keep `prev`, so it settles at once.
  useEffect(measure);

  const box = boxes[value];
  useTweenTo(
    highlight,
    box === undefined
      ? { opacity: 0 }
      : pills
        ? { x: box.x, y: box.y, width: box.width, height: box.height, opacity: 1 }
        : underline
          ? { x: box.x + UNDERLINE_INSET, width: box.width - 2 * UNDERLINE_INSET, opacity: 1 }
          : { x: box.x, width: box.width, opacity: 1 }
  );

  return (
    <View
      accessibilityRole="tablist"
      aria-label={label}
      style={
        pills
          ? { flexDirection: "row", flexWrap: "wrap", gap: 8, flexShrink: 1 }
          : underline
            ? { flexDirection: "row", gap: 2, flexShrink: 1 }
            : {
                flexDirection: "row",
                alignSelf: stretch ? "stretch" : "flex-start",
                padding: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: c.hairline,
                backgroundColor: c.panel,
              }
      }
    >
      <View
        ref={highlight}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          opacity: 0,
          borderRadius: 999,
          backgroundColor: c.accent,
          ...(pills
            ? {}
            : underline
              ? { top: undefined, bottom: 0, height: 3, borderRadius: 3, backgroundColor: c.text }
              : { top: 4, height: undefined, bottom: 4 }),
        }}
      />
      {tabs.map((tab) => (
        <Tab
          key={tab.value}
          label={tab.label}
          count={tab.count}
          dot={tab.dot}
          icon={tab.icon}
          look={pills ? "pill" : underline ? "underline" : stretch ? "stretch" : "segment"}
          selected={tab.value === value}
          onPress={() => onChange(tab.value)}
          onElement={(el) => {
            if (el === null) elements.current.delete(tab.value);
            else elements.current.set(tab.value, el);
          }}
          onResize={measure}
        />
      ))}
    </View>
  );
}

/**
 * One tab: its words ease to the highlight's colour as the highlight slides under them, and to
 * the page's ink while it's hovered or focused. As a pill it has its own outline, which darkens
 * on hover or focus and takes the highlight's colour when chosen.
 */
function Tab({
  label,
  count,
  dot,
  icon,
  look,
  selected,
  onPress,
  onElement,
  onResize,
}: {
  label: string;
  count?: number;
  dot?: string;
  icon?: TabIcon;
  look: "segment" | "stretch" | "pill" | "underline";
  selected: boolean;
  onPress: () => void;
  /** The tab's element on the page (a React Native Web view is its DOM node), for measuring. */
  onElement: (el: HTMLElement | null) => void;
  onResize: () => void;
}): JSX.Element {
  const c = usePageColors();
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  const pill = look === "pill";
  // Under a bar the chosen tab's words stay the page's ink; on a highlight they take its colour.
  const chosenInk = look === "underline" ? c.text : c.accentText;
  // The colours are GSAP's once on screen; React only gives the first ones.
  const [first] = useState(() => ({
    words: selected ? chosenInk : c.muted,
    border: selected ? c.accent : c.hairline,
    icon: selected ? 1 : ICON_DIM,
  }));
  const tab = useRef<ComponentRef<typeof Pressable> | null>(null);
  const words = useRef<ComponentRef<typeof Text>>(null);
  const number = useRef<ComponentRef<typeof Text>>(null);
  const glyph = useRef<ComponentRef<typeof View>>(null);
  useTweenTo(words, { color: selected ? chosenInk : lit ? c.text : c.muted }, 0.28);
  useTweenTo(number, { color: selected ? chosenInk : c.muted }, 0.28);
  useTweenTo(glyph, { opacity: selected || lit ? 1 : ICON_DIM }, 0.28);
  useTweenTo(
    tab,
    pill ? { borderColor: selected ? c.accent : lit ? c.text : c.hairline } : {},
    0.28
  );

  return (
    <Pressable
      ref={(el) => {
        tab.current = el;
        onElement(el as unknown as HTMLElement | null);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      // React Native Web doesn't turn accessibilityState into aria-selected for tabs.
      aria-selected={selected}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      onLayout={onResize}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: look === "underline" ? 10 : 14,
        paddingVertical: look === "underline" ? 15 : 7,
        ...(look === "stretch" ? { flex: 1 } : {}),
        ...(pill ? { borderRadius: 999, borderWidth: 1, borderColor: first.border } : {}),
      }}
    >
      {icon !== undefined ? (
        <View ref={glyph} style={{ opacity: first.icon }}>
          <Ionicons name={icon} size={16} color={c.text} />
        </View>
      ) : null}
      {dot !== undefined ? (
        // A thin ring keeps a light dot (yellow) visible on the highlight in dark mode.
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: dot,
            borderWidth: 1,
            borderColor: "rgba(17,17,17,0.25)",
          }}
        />
      ) : null}
      <Text ref={words} style={{ ...webType.small, fontWeight: "600", color: first.words }}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text ref={number} style={{ ...webType.tiny, color: first.words }}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}
