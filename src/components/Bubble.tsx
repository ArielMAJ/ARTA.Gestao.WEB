import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { dayName, timeOf } from "@/lib/dates";
import { useMode, useTheme } from "@/lib/theme";
import { Icon, Text } from "./ui";

/** How much a bubble leaves at its side, for its tail */
export const TAIL = 8;

/** A message of a conversation: the ones of the person at the right, and the others at the left. */
export function Bubble({
  text,
  label,
  when,
  isTheirs = false,
  isSent = true,
  isFirst = true,
  isRead = false,
  children,
}: {
  text?: string;
  /** Who said it and when, for who can't see the side it is on */
  label: string;
  /** Nothing while it is being written */
  when?: string;
  isTheirs?: boolean;
  /** It arrived. Only the ones of the person say it */
  isSent?: boolean;
  /** After someone else. The next ones of the same person have no tail */
  isFirst?: boolean;
  /** Screen readers say it when it arrives */
  isRead?: boolean;
  /** What comes before the text, such as who said it and the files */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isDark = useMode() === "dark";
  const color = isTheirs ? theme.surface : theme.accentSoft;
  const hasCheck = !isTheirs && isSent;
  const time = when && timeOf(when);
  return (
    <View
      role="group"
      aria-label={label}
      style={[
        {
          alignSelf: isTheirs ? "flex-start" : "flex-end",
          maxWidth: "88%",
          marginHorizontal: TAIL,
        },
        !isDark && { filter: "drop-shadow(0 1px 1px rgba(12, 18, 24, 0.1))" },
      ]}
    >
      {isFirst && (
        <View
          style={{
            position: "absolute",
            top: 0,
            [isTheirs ? "left" : "right"]: -TAIL,
            transform: [{ scaleX: isTheirs ? 1 : -1 }],
          }}
        >
          <Svg width={TAIL + 1} height={13}>
            <Path d="M0 0 H9 V13 C8 7 4 3 0 0 Z" fill={color} />
          </Svg>
        </View>
      )}
      <View
        style={{
          gap: 4,
          paddingVertical: 7,
          paddingHorizontal: 11,
          borderRadius: 14,
          backgroundColor: color,
          ...(isFirst && {
            [isTheirs ? "borderTopLeftRadius" : "borderTopRightRadius"]: 0,
          }),
        }}
      >
        {children}
        {!!text && (
          <Text
            selectable
            accessibilityLiveRegion={isRead ? "polite" : "none"}
            style={{ fontSize: 16, lineHeight: 22 }}
          >
            {text}
            {/* The last line leaves room for the time, or it goes to one of its own */}
            {!!time && (
              <Text style={{ fontSize: 13 }}>{room(time, hasCheck)}</Text>
            )}
          </Text>
        )}
        {!!time && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-end",
              gap: 3,
              ...(!!text && { position: "absolute", right: 9, bottom: 5 }),
            }}
          >
            <Text
              style={{ fontSize: 11.5, lineHeight: 15, color: theme.muted }}
            >
              {time}
            </Text>
            {hasCheck && (
              <View role="img" aria-label={t("common.sent")}>
                <Icon name="check" size={12} color={theme.accent} />
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

/** In spaces as wide as the letters are high. "2:20 PM" needs more than "14:20" */
const room = (time: string, hasCheck: boolean) =>
  "\u2003".repeat(
    Math.ceil((time.length * 6.5 + (hasCheck ? 15 : 0) + 4) / 13)
  );

/** Before the first message of each day */
export function DayChip({ day }: { day: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: "center",
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 10,
        backgroundColor: theme.surface,
      }}
    >
      <Text kind="small" tone="muted">
        {dayName(day)}
      </Text>
    </View>
  );
}
