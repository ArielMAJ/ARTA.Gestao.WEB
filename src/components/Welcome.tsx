import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useMe } from "@/lib/me";
import { RADIUS, useTheme } from "@/lib/theme";
import { useAdd } from "./Add";
import { softPress } from "./motion";
import { Icon, type IconName, Row, Text } from "./ui";

/** The assistant when a conversation hasn't begun: who it is for, and three ways in. */
export function Welcome({
  onTalk,
  onPhoto,
  onAsk,
}: {
  onTalk: () => void;
  onPhoto: () => void;
  onAsk: (question: string) => void;
}) {
  const { t } = useTranslation();
  const name = useMe().data?.name.split(" ")[0] ?? "";
  const question = t("assistant.ways.ask.question");
  return (
    <View
      {...{ dataSet: { comes: "" } }}
      style={{ flexGrow: 1, justifyContent: "center", gap: 22 }}
    >
      <Text
        kind="title"
        style={{ fontSize: 26, lineHeight: 32, textAlign: "center" }}
      >
        {t("assistant.greeting", { name })}
      </Text>
      <View
        style={{ gap: 4, alignSelf: "center", width: "100%", maxWidth: 460 }}
      >
        <Way
          icon="mic"
          title={t("assistant.ways.talk.title")}
          text={t("assistant.ways.talk.text")}
          onPress={onTalk}
        />
        <Way
          icon="camera"
          title={t("assistant.ways.photo.title")}
          text={t("assistant.ways.photo.text")}
          onPress={onPhoto}
        />
        <Way
          icon="help-circle"
          title={t("assistant.ways.ask.title")}
          text={question}
          onPress={() => onAsk(question)}
        />
      </View>
    </View>
  );
}

function Way({
  icon,
  title,
  text,
  onPress,
}: {
  icon: IconName;
  title: string;
  text: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minHeight: 58,
          paddingHorizontal: 10,
          paddingVertical: 8,
          borderRadius: RADIUS.panel,
          backgroundColor: pressed ? theme.surface : "transparent",
        },
        softPress,
      ]}
    >
      <Icon name={icon} size={22} color={theme.accent} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong" style={{ fontSize: 17, lineHeight: 22 }}>
          {title}
        </Text>
        <Text kind="small" tone="muted">
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

/** For who prefers to write it down, without the AI. */
export function ByHand() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { openExpense } = useAdd();
  const link = (label: string, spoken: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 6,
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text kind="strong" style={{ color: theme.accent }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <Row wrap gap={8} style={{ justifyContent: "center" }}>
      <Text tone="muted">{t("add.byHand")}</Text>
      {link(t("add.service"), t("services.add"), () =>
        router.navigate("/services/new")
      )}
      {link(t("expense.one"), t("expense.add"), () => openExpense(null))}
    </Row>
  );
}
