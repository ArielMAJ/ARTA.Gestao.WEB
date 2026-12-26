import { type ReactNode, useEffect, useState } from "react";
import { Animated, Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { RADIUS, font, useTheme } from "@/lib/theme";
import type { Status } from "@/lib/types";
import { go, useSmooth } from "./motion";
import { Icon, type IconName, Text } from "./ui";

/**
 * The highlighter that is passed over what was already billed, as it is done in the
 * notebook. It is drawn from one side to the other when the status changes.
 */
export function Marker({
  on,
  children,
  delay = 0,
}: {
  on: boolean;
  children: ReactNode;
  /** For the first time that it is seen, in the login page */
  delay?: number;
}) {
  const theme = useTheme();
  const [late, setLate] = useState(delay > 0);
  useEffect(() => {
    if (!delay) return;
    const timer = setTimeout(() => setLate(false), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  const drawn = useSmooth(on && !late ? 1 : 0, 420);
  return (
    <View style={{ alignSelf: "flex-start", justifyContent: "center" }}>
      {/* A little longer than the text, as by hand */}
      <View
        aria-hidden
        style={{ position: "absolute", left: -5, right: -5, top: 1, bottom: 0 }}
      >
        <Animated.View
          style={{
            height: "100%",
            width: drawn.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
            borderRadius: 3,
            transform: [{ skewX: "-8deg" }, { rotate: "-0.6deg" }],
            backgroundColor: theme.marker,
          }}
        />
      </View>
      {children}
    </View>
  );
}

/** A Brazilian plate, which is how people recognize a car here. */
export function Plate({ children }: { children: string }) {
  const isMercosul = /^[A-Z]{3}\d[A-Z]/.test(children);
  return (
    <View
      accessible
      accessibilityLabel={children}
      style={{
        alignSelf: "flex-start",
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "#1A2430",
        backgroundColor: isMercosul ? "#FFFFFF" : "#D5D9DD",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 4,
          backgroundColor: isMercosul ? "#1B4AA0" : "#AEB5BC",
        }}
      />
      <Text
        style={{
          paddingHorizontal: 6,
          color: "#1A2430",
          fontFamily: font.figure,
          fontSize: 14,
          lineHeight: 18,
          letterSpacing: 0.6,
        }}
      >
        {isMercosul ? children : `${children.slice(0, 3)}-${children.slice(3)}`}
      </Text>
    </View>
  );
}

const STATUS_ICONS: Record<Status, IconName> = {
  scheduled: "calendar",
  done: "clock",
  billed: "send",
  paid: "check-circle",
  cancelled: "slash",
};

/** The icon and the word, so that it never depends only on a color. */
export function StatusMark({ status }: { status: Status }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const color =
    status === "paid"
      ? theme.income
      : status === "done"
        ? theme.late
        : status === "billed"
          ? theme.onMarker
          : theme.muted;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: status === "billed" ? 6 : 0,
        borderRadius: 4,
        backgroundColor: status === "billed" ? theme.marker : undefined,
      }}
    >
      <Icon name={STATUS_ICONS[status]} size={13} color={color} />
      <Text kind="small" style={{ color, fontFamily: font.medium }}>
        {t(`status.${status}`)}
      </Text>
    </View>
  );
}

/** The first letters of the company, in its color. */
export function CompanyMark({
  name,
  size = 36,
  onSide,
}: {
  name: string;
  size?: number;
  onSide?: boolean;
}) {
  const theme = useTheme();
  const words = name
    .split(/\s+/)
    .filter((word) => word.length > 2 || /\d/.test(word));
  const letters = (words.length ? words : [name])
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: onSide ? theme.onSide : theme.fill,
      }}
    >
      <Text
        style={{
          color: onSide ? theme.side : theme.onFill,
          fontFamily: font.figure,
          fontSize: size * 0.46,
          lineHeight: size * 0.6,
        }}
      >
        {letters}
      </Text>
    </View>
  );
}

/** The shape of what is coming, with a light that passes over it. */
export function Skeleton({
  height,
  width = "100%",
}: {
  height: number;
  width?: number | `${number}%`;
}) {
  const theme = useTheme();
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const pass = Animated.loop(
      Animated.sequence([go(light, 1, 700), go(light, 0, 700)])
    );
    pass.start();
    return () => pass.stop();
  }, [light]);
  return (
    <Animated.View
      aria-hidden
      style={{
        height,
        width,
        borderRadius: 8,
        backgroundColor: theme.edge,
        opacity: light.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, 1],
        }),
      }}
    />
  );
}

/** In the place of one line of text, with all of its height, so that nothing moves after */
export function Line({
  height,
  bar,
  width,
}: {
  height: number;
  bar: number;
  width: number | `${number}%`;
}) {
  return (
    <View style={{ height, justifyContent: "center" }}>
      <Skeleton height={bar} width={width} />
    </View>
  );
}

/** With the parts that a row or a panel has, and not only a box. */
function SkeletonCard({ height, index }: { height: number; index: number }) {
  const theme = useTheme();
  if (height < 60) return <Skeleton height={height} />;
  // Not all of them with the same length, as texts never have
  const long = `${[62, 48, 56][index % 3]}%` as const;
  const short = `${[34, 42, 28][index % 3]}%` as const;
  return (
    <View
      style={{
        minHeight: height,
        padding: 14,
        gap: 12,
        justifyContent: "center",
        borderRadius: RADIUS.panel,
        borderWidth: 1,
        borderColor: theme.edge,
        backgroundColor: theme.surface,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Skeleton height={14} width={short} />
        </View>
        <Skeleton height={16} width={76} />
      </View>
      <Skeleton height={12} width={long} />
      {height > 120 && (
        <>
          <Skeleton height={12} width="80%" />
          <Skeleton height={12} width={short} />
        </>
      )}
    </View>
  );
}

/** Rows of a list that is still coming. */
export function SkeletonList({ rows = 5, height = 76 }) {
  const { t } = useTranslation();
  return (
    <View accessibilityLabel={t("common.loading")} style={{ gap: 10 }}>
      {Array.from({ length: rows }, (_, index) => (
        <SkeletonCard key={index} height={height} index={index} />
      ))}
    </View>
  );
}

/** Numbers of the same width, so that the columns stay aligned. Only on the web */
export const aligned = Platform.select({
  web: { fontVariant: ["tabular-nums" as const] },
  default: { fontVariant: ["tabular-nums" as const] },
});
