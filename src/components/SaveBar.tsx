import type { ReactNode } from "react";
import {
  Platform,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import { useKeyboardArea } from "@/lib/in-sight";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import { Button } from "./ui";

/** Stays by the thumb while the page is longer than the screen. */
const sticky = Platform.select({
  web: { position: "sticky", bottom: 10, zIndex: 1 } as unknown as ViewStyle,
});

/** What scrolls to a field has to leave it above this */
const bar = { dataSet: { bar: "yes" } } as object;

export function SaveBar({
  label,
  busy,
  disabled,
  onPress,
  notice,
  aside,
  children,
}: {
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** What is still missing */
  notice?: ReactNode;
  /** Another thing to do, before the button */
  aside?: ReactNode;
  /** Beside the button, such as the total */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const wide = useIsWide();
  const isWriting = !!useKeyboardArea();
  const isTiny = useWindowDimensions().width < 360;
  const button = (
    <Button
      kind="main"
      roomy
      icon="check"
      // Beside a total and another button, the word doesn't fit in a small phone
      iconOnly={isTiny && !!aside}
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
        <View style={{ flexDirection: "row", gap: 10 }}>
          {aside}
          <View style={{ flex: 1 }}>{button}</View>
        </View>
      </View>
    );
  }
  return (
    <View
      {...bar}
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
      {/* With the keyboard open there is only room for what is being written */}
      {!isWriting && notice}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {children && <View style={{ paddingLeft: 8 }}>{children}</View>}
        {aside}
        <View style={{ flex: 1 }}>{button}</View>
      </View>
    </View>
  );
}
