import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useInstall } from "@/lib/install";
import { RADIUS, useTheme } from "@/lib/theme";
import { Entry } from "./Places";
import { Icon, type IconName, Panel, Row, Sheet, Text } from "./ui";

/** In the menu of a phone, until the app is on its home screen. */
export function InstallLine() {
  const { t } = useTranslation();
  const { way, ask } = useInstall();
  const [isShowing, setIsShowing] = useState(false);
  if (!way) return null;
  return (
    <Panel style={{ paddingVertical: 6 }}>
      <Entry
        icon="download"
        name={t("install.title")}
        text={t("install.about")}
        onPress={way === "ask" ? ask : () => setIsShowing(true)}
      />
      <Sheet
        open={isShowing}
        title={t("install.onIphone")}
        onClose={() => setIsShowing(false)}
      >
        <Step icon="share" text={t("install.share")} />
        <Step icon="plus-square" text={t("install.add")} />
        <Step icon="home" text={t("install.done")} />
      </Sheet>
    </Panel>
  );
}

function Step({ icon, text }: { icon: IconName; text: string }) {
  const theme = useTheme();
  return (
    <Row gap={14}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: RADIUS.control,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.accentSoft,
        }}
      >
        <Icon name={icon} size={21} color={theme.accent} />
      </View>
      <Text style={{ flex: 1 }}>{text}</Text>
    </Row>
  );
}
