import type { JSX } from "react";
import { Pressable, Text, View } from "react-native";

import { fonts, usePageColors } from "@/components/ui/theme";

import { clock } from "./rules";

/** "00:00" … "23:00". */
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

/**
 * A team time, on the hour (the user's call, 14 Nov: one hourly job sends the digest and the
 * reminder), as a grid of the day's 24 hours. The same on the phone and the website, and nothing
 * to drag inside a sheet.
 */
export function HourPicker({
  value,
  onChange,
  label,
}: {
  /** "HH:00". */
  value: string;
  onChange: (value: string) => void;
  /** What the time is for, for screen readers (e.g. "Morning digest time"). */
  label: string;
}): JSX.Element {
  const c = usePageColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20 }}
    >
      {HOURS.map((hour) => {
        const on = hour === value;
        return (
          <Pressable
            key={hour}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={clock(hour)}
            onPress={() => onChange(hour)}
            className="active:opacity-70"
            style={{
              width: "23%",
              flexGrow: 1,
              alignItems: "center",
              paddingVertical: 10,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: on ? c.accent : c.hairline,
              backgroundColor: on ? c.accent : c.panelRaised,
            }}
          >
            <Text
              style={{
                fontFamily: on ? fonts.extraBold : fonts.semibold,
                fontSize: 14,
                color: on ? c.accentText : c.text,
              }}
            >
              {clock(hour)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
