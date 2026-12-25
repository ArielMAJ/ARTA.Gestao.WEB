import { Redirect, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { CreditsPanel } from "@/components/CreditPanels";
import { FeaturesPanel } from "@/components/FeaturesPanel";
import {
  AiPanel,
  AllCompanies,
  TotalsPanel,
} from "@/components/PlatformPanels";
import { Button, Panel, Screen, Text } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { useMe } from "@/lib/me";

/** For who takes care of every company. */
export default function Platform() {
  const { t } = useTranslation();
  const { company } = useCompanies();
  if (!useMe().data?.is_admin) return <Redirect href="/" />;
  return (
    <Screen
      title={t("nav.platform")}
      subtitle={t("platform.subtitle")}
      // Without one there is no menu
      actions={
        !company && (
          <Button
            icon="arrow-left"
            label={t("common.back")}
            onPress={() => router.navigate("/")}
          />
        )
      }
    >
      <TotalsPanel />
      <FeaturesPanel />
      <CreditsPanel />
      <Panel>
        <Text kind="heading">{t("platform.companies")}</Text>
        <Text tone="muted">{t("platform.visitText")}</Text>
        <AllCompanies />
      </Panel>
      <AiPanel />
    </Screen>
  );
}
