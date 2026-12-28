import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { PLACES, kindOf } from "@/lib/ai-places";
import { RADIUS, useTheme } from "@/lib/theme";
import { AI_COLOR } from "./AiButton";
import { softPress } from "./motion";
import { Chip, Icon, Notice, Row, Text } from "./ui";

/** How a conversation begins: where the person is and what can change. The app says it, so
 * it shows at once and costs nothing. */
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
  const { icon, type, reach } = PLACES[kind];
  const isWarning = reach === "all";
  return (
    <View style={{ gap: 12 }}>
      <Pressable
        accessibilityRole={onOpen ? "link" : undefined}
        disabled={!onOpen}
        onPress={onOpen}
        style={({ pressed }) => [
          {
            gap: 10,
            padding: 14,
            borderRadius: RADIUS.panel,
            borderWidth: 1,
            borderColor: AI_COLOR,
            backgroundColor: pressed ? theme.sunken : theme.surface,
          },
          softPress,
        ]}
      >
        <Row gap={12}>
          <Icon name={icon} size={20} color={theme.accent} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text kind="small" tone="muted">
              {t(isPast ? "place.began" : "place.here", {
                type: t(`place.types.${type}`),
              })}
            </Text>
            <Text kind="strong">{name}</Text>
            {!!details && (
              <Text kind="small" tone="muted">
                {details}
              </Text>
            )}
          </View>
          {onOpen && <Icon name="chevron-right" color={theme.muted} />}
        </Row>
        {!isPast && (
          <Row gap={8}>
            <Icon
              name={isWarning ? "alert-triangle" : "shield"}
              size={14}
              color={isWarning ? theme.late : theme.muted}
            />
            <Text
              kind="small"
              tone={isWarning ? "late" : "muted"}
              style={{ flex: 1 }}
            >
              {t(`place.reach.${reach}`)}
            </Text>
          </Row>
        )}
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
  const kind = kindOf(about);
  if (!kind) return null;
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 17, lineHeight: 24 }}>
        {t(`place.of.${kind}.ask`)}
      </Text>
      <View style={{ gap: 8, alignItems: "flex-start" }}>
        {(["one", "two"] as const).map((which) => {
          const chip = t(`place.of.${kind}.${which}`);
          return (
            <Chip
              key={which}
              on={false}
              label={chip}
              onPress={() => onChoose(chip)}
            />
          );
        })}
      </View>
    </View>
  );
}
