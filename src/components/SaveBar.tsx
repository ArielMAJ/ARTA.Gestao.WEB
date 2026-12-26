import type { ReactNode } from "react";
import { Platform, View, type ViewStyle } from "react-native";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { Button } from "./ui";

/** Stays by the thumb while the page is longer than the screen. */
const sticky = Platform.select({
  web: { position: "sticky", bottom: 10, zIndex: 1 } as unknown as ViewStyle,
});

export function SaveBar({
  label,
  busy,
  disabled,
  onPress,
  notice,
  children,
}: {
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** What is still missing */
  notice?: ReactNode;
  /** Beside the button, such as the total */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const wide = useIsWide();
  const button = (
    <Button
      kind="main"
      roomy
      icon="check"
      label={label}
      busy={busy}
      disabled={disabled}
      onPress={onPress}
    />
  );
  if (wide) {
    return (
      <View style={{ gap: 10 }}>
        {notice}
        {button}
      </View>
    );
  }
  return (
    <View
      style={[
        {
          gap: 8,
          padding: 8,
          borderRadius: RADIUS.panel + 4,
          borderWidth: 1,
          borderColor: theme.edge,
          backgroundColor: theme.surface,
          boxShadow: "0 4px 18px rgba(12, 18, 24, 0.18)",
        },
        sticky,
      ]}
    >
      {notice}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {children && <View style={{ paddingLeft: 8 }}>{children}</View>}
        <View style={{ flex: 1 }}>{button}</View>
      </View>
    </View>
  );
}
