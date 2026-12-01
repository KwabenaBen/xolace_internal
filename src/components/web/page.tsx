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
import { webType } from "./web-theme";

/** The website's pages: as wide as the Board, centred past that. */
export const WEB_PAGE_MAX_WIDTH = 1280;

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
  return (
    <Pressable accessibilityRole="link" onPress={onPress} {...hover} hitSlop={6}>
      <Text
        style={{
          ...webType.small,
          color: hovered ? c.text : c.muted,
          textDecorationLine: hovered ? "underline" : "none",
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
 * count. `segmented` (the default) sits the tabs in one outlined capsule; `pills` makes each tab
 * its own outlined pill (they wrap onto a second line when the row runs out), after the VOXIE
 * reference's filter chips, with the highlight sliding between them. Arrow keys aren't needed:
 * each tab is its own button in the Tab order.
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
}: {
  /** Each tab's words, count and (pills only) a coloured dot before the words. */
  tabs: { value: T; label: string; count?: number; dot?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** What the tabs choose, for screen readers. */
  label: string;
  variant?: "segmented" | "pills";
}): JSX.Element {
  const c = usePageColors();
  const pills = variant === "pills";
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
        : { x: box.x, width: box.width, opacity: 1 }
  );

  return (
    <View
      accessibilityRole="tablist"
      aria-label={label}
      style={
        pills
          ? { flexDirection: "row", flexWrap: "wrap", gap: 8, flexShrink: 1 }
          : {
              flexDirection: "row",
              alignSelf: "flex-start",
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
          ...(pills ? {} : { top: 4, height: undefined, bottom: 4 }),
        }}
      />
      {tabs.map((tab) => (
        <Tab
          key={tab.value}
          label={tab.label}
          count={tab.count}
          dot={tab.dot}
          pill={pills}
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
  pill,
  selected,
  onPress,
  onElement,
  onResize,
}: {
  label: string;
  count?: number;
  dot?: string;
  pill: boolean;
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
  // The colours are GSAP's once on screen; React only gives the first ones.
  const [first] = useState(() => ({
    words: selected ? c.accentText : c.muted,
    border: selected ? c.accent : c.hairline,
  }));
  const tab = useRef<ComponentRef<typeof Pressable> | null>(null);
  const words = useRef<ComponentRef<typeof Text>>(null);
  const number = useRef<ComponentRef<typeof Text>>(null);
  useTweenTo(words, { color: selected ? c.accentText : lit ? c.text : c.muted }, 0.28);
  useTweenTo(number, { color: selected ? c.accentText : c.muted }, 0.28);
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
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 7,
        ...(pill ? { borderRadius: 999, borderWidth: 1, borderColor: first.border } : {}),
      }}
    >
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
