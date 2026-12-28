import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, View } from "react-native";
import { useIsWide, useTheme } from "@/lib/theme";
import { useSmooth } from "./motion";
import { Button, Icon, type IconName, Text } from "./ui";

/** What can go with a message, behind one small button. */
export function Attach({
  disabled,
  onPick,
}: {
  disabled?: boolean;
  onPick: (from: "camera" | "library") => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const [isOpen, setIsOpen] = useState(false);
  const shown = useSmooth(isOpen ? 1 : 0, 180);
  const whole = useRef<ComponentRef<typeof View>>(null);
  // On a computer, the camera would only ask for a file too
  const hasCamera = Platform.OS !== "web" || !wide;

  useEffect(() => {
    if (!isOpen || Platform.OS !== "web") return;
    const outside = ({ target }: Event) => {
      const element = whole.current as unknown as HTMLElement | null;
      if (!element?.contains(target as Node)) setIsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only the menu, and not also the sheet where it is
      event.stopImmediatePropagation();
      setIsOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [isOpen]);

  if (!hasCamera) {
    return (
      <Button
        iconOnly
        round
        icon="plus"
        label={t("capture.choosePhotos")}
        disabled={disabled}
        onPress={() => onPick("library")}
      />
    );
  }
  const options: [IconName, string, "camera" | "library"][] = [
    ["camera", t("capture.takePhoto"), "camera"],
    ["image", t("capture.choosePhotos"), "library"],
  ];
  return (
    <View ref={whole}>
      <Animated.View
        aria-hidden={!isOpen}
        pointerEvents={isOpen ? "auto" : "none"}
        style={{
          position: "absolute",
          bottom: 48,
          left: 0,
          width: 220,
          padding: 6,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: theme.edge,
          backgroundColor: theme.surface,
          boxShadow: "0 4px 24px rgba(12, 18, 24, 0.16)",
          opacity: shown,
          transform: [
            {
              translateY: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        {options.map(([icon, label, from]) => (
          <Pressable
            key={from}
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={!isOpen}
            onPress={() => {
              setIsOpen(false);
              onPick(from);
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 12,
              borderRadius: 11,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              backgroundColor: pressed ? theme.sunken : "transparent",
            })}
          >
            <Icon name={icon} size={18} color={theme.muted} />
            <Text>{label}</Text>
          </Pressable>
        ))}
      </Animated.View>
      <Button
        iconOnly
        round
        icon="plus"
        label={t("capture.attach")}
        expanded={isOpen}
        disabled={disabled}
        onPress={() => setIsOpen(!isOpen)}
      />
    </View>
  );
}
