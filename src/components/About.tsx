import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { APP_NAME, AUTHOR, MAKER } from "@/lib/about";
import { RADIUS, useTheme } from "@/lib/theme";
import { Button, Icon, type IconName, Row, Sheet, Text } from "./ui";

/** Small, under the settings of language and mode, before and after logging in. */
export function AboutLink({ color }: { color?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          alignSelf: "center",
          justifyContent: "center",
          minHeight: 32,
          paddingHorizontal: 12,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text kind="small" tone="muted" style={color ? { color } : undefined}>
          {t("about.link", { maker: MAKER })}
        </Text>
      </Pressable>
      <Sheet open={open} title={APP_NAME} onClose={() => setOpen(false)}>
        <About />
      </Sheet>
    </>
  );
}

const REASONS: [IconName, "ai" | "price" | "money" | "fit"][] = [
  ["zap", "ai"],
  ["check-circle", "price"],
  ["trending-up", "money"],
  ["sliders", "fit"],
];

function About() {
  const { t } = useTranslation();
  const theme = useTheme();
  const write = (subject: string) =>
    Linking.openURL(
      `mailto:${AUTHOR.email}?subject=${encodeURIComponent(subject)}`
    );
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <Text kind="title">{t("about.headline")}</Text>
        <Text tone="muted">{t("about.what")}</Text>
      </View>
      {REASONS.map(([icon, reason]) => (
        <View key={reason} style={{ flexDirection: "row", gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: RADIUS.control,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.accentSoft,
            }}
          >
            <Icon name={icon} size={20} color={theme.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text kind="strong">{t(`about.${reason}Title`)}</Text>
            <Text tone="muted">{t(`about.${reason}`)}</Text>
          </View>
        </View>
      ))}
      <View
        style={{
          gap: 10,
          padding: 14,
          borderRadius: RADIUS.panel,
          backgroundColor: theme.sunken,
        }}
      >
        <Text kind="heading">{t("about.contact")}</Text>
        <Text selectable>
          {t("about.contactText", { email: AUTHOR.email })}
        </Text>
        <Row wrap>
          <Button
            kind="main"
            icon="mail"
            label={t("about.feature")}
            onPress={() => write(t("about.featureSubject", { app: APP_NAME }))}
          />
          <Button
            icon="alert-triangle"
            label={t("about.bug")}
            onPress={() => write(t("about.bugSubject", { app: APP_NAME }))}
          />
        </Row>
      </View>
      <View style={{ gap: 8 }}>
        <Text kind="small" tone="muted">
          {t("about.whoText", { maker: MAKER, author: AUTHOR.name })}
        </Text>
        <Row wrap>
          <Button
            icon="user"
            label={t("about.portfolio")}
            onPress={() => Linking.openURL(AUTHOR.portfolio)}
          />
          <Button
            icon="code"
            label={t("about.code")}
            onPress={() => Linking.openURL(AUTHOR.code)}
          />
        </Row>
      </View>
    </View>
  );
}
