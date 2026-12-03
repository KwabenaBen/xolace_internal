import { Ionicons } from "@expo/vector-icons";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type JSX } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { PageColors } from "@/components/ui/theme";

import { useTweenTo } from "../motion";
import { SlidingTabs } from "../page";
import { useHover } from "../use-hover";
import { pressOnSpace, webType } from "../web-theme";

import type { LogsTab } from "./logs-data";
import type { FeedFilter } from "./person-logs-data";

/**
 * The logs pages' search and filter (after the Tasktally pin's top bar), shared by the Logs page
 * and a person's logs: a search box with a clear button (Escape clears too), and a Filter button
 * whose short list closes on Escape, a click outside, or tabbing past it.
 */

const CLEAR = "rgba(127,127,127,0)";
const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: "everything", label: "Everything" },
  { value: "tasks", label: "Mentions a task" },
  { value: "edited", label: "Edited after writing" },
];

/**
 * The search box: an icon, the field, a clear button once there's text (Escape clears too); the
 * edge darkens on focus.
 */
export function SearchField({
  c,
  value,
  onChange,
  placeholder,
}: {
  c: PageColors;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
}): JSX.Element {
  const [focused, setFocused] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(box, { borderColor: focused ? c.text : c.hairline }, 0.2);
  const clear = () => {
    onChange("");
    // The clear button goes away: the keyboard stays in the search box.
    input.current?.focus();
  };
  return (
    <View
      ref={box}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        // Gives way first when the top bar is tight (a 1000 px window, a long button).
        width: 320,
        flexShrink: 1,
        minWidth: 170,
        height: 38,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: c.page,
        paddingHorizontal: 12,
      }}
    >
      <Ionicons name="search-outline" size={15} color={c.muted} />
      <TextInput
        ref={input}
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyPress={(event) => {
          if (event.nativeEvent.key === "Escape" && value !== "") onChange("");
        }}
        style={{
          flex: 1,
          ...webType.small,
          fontWeight: "500",
          color: c.text,
          ...({ outlineStyle: "none" } as object),
        }}
      />
      {value !== "" ? <ClearButton c={c} onPress={clear} /> : null}
    </View>
  );
}

function ClearButton({ c, onPress }: { c: PageColors; onPress: () => void }): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Clear the search"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      hitSlop={8}
      style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name="close-circle" size={17} color={hovered || focused ? c.text : c.muted} />
    </Pressable>
  );
}

/**
 * The Filter: a button that opens a short list of what kind of log to show (Up and Down move
 * through it). Escape, a click outside, or moving the keyboard out of it closes it, and the
 * keyboard goes back to the button.
 */
export function FilterMenu({
  c,
  value,
  onChange,
}: {
  c: PageColors;
  value: FeedFilter;
  onChange: (value: FeedFilter) => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const menu = useRef<ComponentRef<typeof View>>(null);
  const [rest] = useState(c.hairline);
  useTweenTo(button, { borderColor: hovered || focused || open ? c.text : c.hairline }, 0.2);
  const chosen = FILTERS.find((option) => option.value === value);

  const close = useEffectEvent((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close(true);
        return;
      }
      // Up and Down (Home, End) move through the list, from the button too.
      const list = menu.current as unknown as HTMLElement | null;
      if (list === null || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const items = [...list.querySelectorAll<HTMLElement>('[role="radio"]')];
      if (items.length === 0) return;
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : at === -1
              ? event.key === "ArrowDown"
                ? 0
                : items.length - 1
              : (at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      event.preventDefault();
      items[next].focus();
    };
    // Closes once the keyboard has moved on past the list.
    const onFocusIn = (event: FocusEvent) => {
      const list = menu.current as unknown as HTMLElement | null;
      const from = button.current as unknown as HTMLElement | null;
      const target = event.target as Node | null;
      if (list !== null && target !== null && !list.contains(target) && target !== from) {
        close(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  return (
    <View style={{ position: "relative", zIndex: 3 }}>
      <Pressable
        ref={button}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Filter: ${chosen?.label ?? "Everything"}`}
        onPress={() => setOpen((was) => !was)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...hover}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          height: 38,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: rest,
          backgroundColor: c.page,
          paddingHorizontal: 12,
        }}
      >
        <Ionicons
          name="options-outline"
          size={15}
          color={value === "everything" ? c.muted : c.text}
        />
        <Text
          style={{
            ...webType.small,
            fontWeight: "500",
            color: value === "everything" ? c.muted : c.text,
          }}
        >
          {value === "everything" ? "Filter" : chosen?.label}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={c.muted} />
      </Pressable>
      {open ? (
        <>
          {/* A click anywhere else closes it (a mouse-only backdrop: not a stop for the keyboard). */}
          <Pressable
            aria-hidden
            accessible={false}
            focusable={false}
            tabIndex={-1}
            onPress={() => setOpen(false)}
            style={styles.backdrop}
          />
          <View
            ref={menu}
            role="radiogroup"
            aria-label="Show"
            style={{
              position: "absolute",
              top: 44,
              right: 0,
              width: 220,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.hairline,
              backgroundColor: c.panel,
              padding: 6,
              gap: 2,
              boxShadow: "0 12px 30px rgba(0,0,0,0.25)",
            }}
          >
            {FILTERS.map((option) => (
              <MenuItem
                key={option.value}
                c={c}
                label={option.label}
                chosen={option.value === value}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                  // The list goes away: the keyboard goes back to the Filter button.
                  button.current?.focus();
                }}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function MenuItem({
  c,
  label,
  chosen,
  onPress,
}: {
  c: PageColors;
  label: string;
  chosen: boolean;
  onPress: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const item = useRef<ComponentRef<typeof Pressable>>(null);
  useTweenTo(item, { backgroundColor: hovered || focused ? c.panelRaised : CLEAR }, 0.15);
  return (
    <Pressable
      ref={item}
      role="radio"
      aria-checked={chosen}
      onPress={onPress}
      {...pressOnSpace(onPress)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        backgroundColor: CLEAR,
      }}
    >
      <Text style={{ ...webType.small, fontWeight: chosen ? "600" : "500", color: c.text }}>
        {label}
      </Text>
      {chosen ? <Ionicons name="checkmark" size={15} color={c.text} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "fixed" as "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});

/** ‹ This week 30 Nov – 6 Dec ›: steps a week back or forward (not past this week). */
export function WeekSwitch({
  c,
  title,
  span,
  onBack,
  onForward,
}: {
  c: PageColors;
  title: string;
  span: string;
  onBack?: () => void;
  onForward?: () => void;
}): JSX.Element {
  return (
    <View
      role="group"
      aria-label={`Week shown: ${title === span ? span : `${title}, ${span}`}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 6 }}
    >
      <StepButton c={c} icon="chevron-back" label="Earlier week" onPress={onBack} />
      <Text style={{ ...webType.small, fontWeight: "600", color: c.text }}>
        {title}
        {title === span ? null : <Text style={{ fontWeight: "500", color: c.muted }}> {span}</Text>}
      </Text>
      <StepButton c={c} icon="chevron-forward" label="Later week" onPress={onForward} />
    </View>
  );
}

function StepButton({
  c,
  icon,
  label,
  onPress,
}: {
  c: PageColors;
  icon: "chevron-back" | "chevron-forward";
  label: string;
  onPress?: () => void;
}): JSX.Element {
  const [hovered, hover] = useHover();
  const [focused, setFocused] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const disabled = onPress === undefined;
  const [rest] = useState(c.hairline);
  useTweenTo(button, { borderColor: (hovered || focused) && !disabled ? c.text : c.hairline }, 0.2);
  return (
    <Pressable
      ref={button}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hover}
      style={{
        width: 28,
        height: 28,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: rest,
        backgroundColor: CLEAR,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Ionicons name={icon} size={14} color={c.text} />
    </Pressable>
  );
}

/**
 * The bar over the feed: All / Logged / Not yet / Missed with their counts, and the week switcher
 * on the right; when the column is too narrow for both (a 1000 px window), the switcher moves up
 * a line (wrap-reverse) so the tabs keep the bar's bottom edge.
 */
export function FeedBar({
  c,
  tab,
  onTab,
  counts,
  week,
}: {
  c: PageColors;
  tab: LogsTab;
  onTab: (tab: LogsTab) => void;
  counts: Record<LogsTab, number>;
  week: { title: string; span: string; onBack?: () => void; onForward?: () => void };
}): JSX.Element {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap-reverse",
        alignItems: "center",
        justifyContent: "space-between",
        columnGap: 12,
        rowGap: 4,
        marginTop: 16,
        borderBottomWidth: 1,
        borderBottomColor: c.hairline,
      }}
    >
      <SlidingTabs<LogsTab>
        label="Which entries"
        variant="underline"
        value={tab}
        onChange={onTab}
        tabs={[
          { value: "all", label: "All", count: counts.all, icon: "pulse-outline" },
          {
            value: "logged",
            label: "Logged",
            count: counts.logged,
            icon: "checkmark-circle-outline",
          },
          { value: "open", label: "Not yet", count: counts.open, icon: "hourglass-outline" },
          { value: "missed", label: "Missed", count: counts.missed, icon: "close-circle-outline" },
        ]}
      />
      {/* On a line of its own, it still sits on the right. */}
      <View style={{ marginLeft: "auto" }}>
        <WeekSwitch c={c} {...week} />
      </View>
    </View>
  );
}
