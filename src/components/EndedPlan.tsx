import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useRights } from "@/lib/company";
import { planLimit } from "@/lib/plan-limit";
import { useTheme } from "@/lib/theme";
import { Actions } from "./Actions";
import { DownloadAll } from "./Download";
import { Leaving } from "./motion";
import { Button, Icon, Panel, Row, Sheet, Text } from "./ui";

const useWhatNow = () => {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  return {
    isAdmin,
    text: t(isAdmin ? "company.endedText" : "company.endedAsk"),
    choose: t("company.choosePlan"),
  };
};
const goChoose = () => {
  planLimit.close();
  router.navigate("/plans" as "/");
};

/** Over the page of a company that isn't free, once its plan ends. */
export function EndedPlan() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isAdmin, text, choose } = useWhatNow();
  const [downloads, setDownloads] = useState(false);
  return (
    <Panel style={{ gap: 12, backgroundColor: `${theme.late}1A` }}>
      <Row>
        <Icon name="lock" size={19} color={theme.late} />
        <Text kind="heading">{t("company.ended")}</Text>
      </Row>
      <Text>{text}</Text>
      {isAdmin && (
        <Button kind="main" roomy label={choose} onPress={goChoose} />
      )}
      {Platform.OS === "web" && (
        <Button
          icon="download"
          label={t("company.downloadData")}
          onPress={() => setDownloads(true)}
        />
      )}
      <Leaving>
        {downloads && (
          <Sheet
            open
            title={t("company.downloadData")}
            onClose={() => setDownloads(false)}
          >
            <DownloadAll kind="services" />
            <DownloadAll kind="expenses" />
          </Sheet>
        )}
      </Leaving>
    </Panel>
  );
}

/** Instead of what someone was going to write down. */
export function EndedSheet() {
  const { t } = useTranslation();
  const { isAdmin, text, choose } = useWhatNow();
  return (
    <Sheet
      open
      title={t("company.ended")}
      onClose={planLimit.close}
      footer={
        <Actions
          main={isAdmin && { label: choose, onPress: goChoose }}
          others={[
            {
              label: t("plans.reached.notNow"),
              tone: "muted" as const,
              onPress: planLimit.close,
            },
          ]}
        />
      }
    >
      <Text>{text}</Text>
    </Sheet>
  );
}
