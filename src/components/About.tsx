import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { APP_NAME, AUTHOR, MAKER } from "@/lib/about";
import { Button, Row, Sheet, Text } from "./ui";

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

function About() {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 12 }}>
      <Text>{t("about.what")}</Text>
      <Text>{t("about.ai")}</Text>
      <Text kind="heading">{t("about.privacy")}</Text>
      <Text>{t("about.privacyText")}</Text>
      <Text kind="heading">{t("about.who")}</Text>
      <Text>{t("about.whoText", { maker: MAKER, author: AUTHOR.name })}</Text>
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
  );
}
