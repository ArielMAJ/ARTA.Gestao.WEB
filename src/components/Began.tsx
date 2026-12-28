import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { PLACES, kindOf } from "@/lib/ai-places";
import { useControlHeight, useTheme } from "@/lib/theme";
import { softOpacity } from "./motion";
import { Icon, Notice, Text } from "./ui";

/** How a conversation begins: where the person is. The app says it, so it shows at once
 * and costs nothing. */
export function Began({
  about,
  name,
  details,
  hasUnsaved,
  isPast,
  onOpen,
}: {
  about: string;
  name: string;
  details?: string;
  hasUnsaved?: boolean;
  /** It is seen later, in another page */
  isPast?: boolean;
  /** To see again what it is about */
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const kind = kindOf(about);
  if (!kind) return null;
  const { icon, type } = PLACES[kind];
  const spoken = t(isPast ? "place.began" : "place.here", {
    type: t(`place.types.${type}`),
  });
  return (
    <View style={{ gap: 12 }}>
      <Pressable
        role={onOpen ? "link" : "group"}
        accessibilityLabel={`${spoken}: ${name}`}
        disabled={!onOpen}
        onPress={onOpen}
        style={({ pressed }) => [
          {
            alignSelf: "flex-start",
            maxWidth: "100%",
            minHeight: onOpen ? 44 : undefined,
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            opacity: pressed ? 0.6 : 1,
          },
          softOpacity,
        ]}
      >
        <Icon name={icon} size={15} color={theme.muted} />
        <Text
          kind="small"
          tone="muted"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {[name, details].filter(Boolean).join(" · ")}
        </Text>
        {onOpen && <Icon name="chevron-right" size={14} color={theme.muted} />}
      </Pressable>
      {hasUnsaved && <Notice tone="late">{t("assistant.unsaved")}</Notice>}
    </View>
  );
}

/** The question of each place, and how people usually answer it. */
export function Suggestions({
  about,
  onChoose,
}: {
  about: string;
  onChoose: (chip: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const height = useControlHeight();
  const kind = kindOf(about);
  if (!kind) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 20, lineHeight: 26, paddingTop: 4 }}>
        {t(`place.of.${kind}.ask`)}
      </Text>
      <View style={{ alignItems: "flex-start" }}>
        {(["one", "two"] as const).map((which) => {
          const chip = t(`place.of.${kind}.${which}`);
          return (
            <Pressable
              key={which}
              accessibilityRole="button"
              accessibilityLabel={chip}
              onPress={() => onChoose(chip)}
              style={({ pressed }) => [
                {
                  minHeight: height,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  opacity: pressed ? 0.6 : 1,
                },
                softOpacity,
              ]}
            >
              <Icon name="corner-down-right" size={16} color={theme.muted} />
              <Text style={{ flexShrink: 1 }}>{chip}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
