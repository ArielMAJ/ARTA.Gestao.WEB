import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { useIsWide, useTheme } from "@/lib/theme";
import type { Visit } from "@/lib/types";
import { aligned } from "./Marks";
import { Icon, Text } from "./ui";

export const VISIT_BAR = 44;

const leftOf = ({ ends_at }: Visit) =>
  Math.max(0, Math.ceil((Date.parse(ends_at) - Date.now()) / 1000));
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** While support is here as this user, over every page. */
export function VisitBar() {
  const { token } = useSession();
  const user = useMe().data;
  return token && user?.visit ? (
    <Bar name={user.name} visit={user.visit} />
  ) : null;
}

function Bar({ name, visit }: { name: string; visit: Visit }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const insets = useSafeAreaInsets();
  const { logout } = useSession();
  const [left, setLeft] = useState(() => leftOf(visit));
  useEffect(() => {
    const timer = setInterval(() => setLeft(leftOf(visit)), 1000);
    return () => clearInterval(timer);
  }, [visit]);
  const isOver = left === 0;
  useEffect(() => {
    if (isOver) void logout();
  }, [isOver, logout]);
  const what = visit.can_change ? "change" : "see";
  const color = theme.onMarker;
  return (
    <View
      role="status"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: VISIT_BAR + insets.top,
        paddingTop: insets.top,
        paddingLeft: wide ? 20 : 14,
        paddingRight: wide ? 8 : 2,
        backgroundColor: theme.marker,
      }}
    >
      <Icon name="eye" size={17} color={color} />
      <View style={{ flex: 1, flexDirection: "row" }}>
        <Text
          kind="strong"
          numberOfLines={1}
          style={{ color, flexShrink: wide ? 0 : 1 }}
        >
          {name}
        </Text>
        <Text numberOfLines={1} style={{ color, flexShrink: wide ? 1 : 0 }}>
          {`\u00a0· ${t(`visit.${wide ? "long" : "short"}.${what}`)}`}
        </Text>
      </View>
      <Text
        kind="small"
        accessibilityLabel={t("visit.left", { time: clock(left) })}
        style={[aligned, { color }]}
      >
        {clock(left)}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={logout}
        style={({ pressed }) => ({
          minHeight: VISIT_BAR,
          paddingHorizontal: 12,
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text kind="strong" style={{ color }}>
          {t("visit.end")}
        </Text>
      </Pressable>
    </View>
  );
}
