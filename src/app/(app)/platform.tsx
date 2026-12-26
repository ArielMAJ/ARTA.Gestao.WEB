import { Redirect, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { CreditsPanel, LimitsPanel } from "@/components/CreditPanels";
import { FeaturesPanel } from "@/components/FeaturesPanel";
import {
  AiPanel,
  AllCompanies,
  TotalsPanel,
} from "@/components/PlatformPanels";
import { Label, Button, Panel, Screen, Text } from "@/components/ui";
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
      tip={{ title: t("nav.platform"), text: t("platform.subtitle") }}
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
      <LimitsPanel />
      <AiPanel />
      {/* The last one, as it can go on and on */}
      <Panel>
        <Label
          kind="heading"
          tip={{
            title: t("platform.companies"),
            text: t("platform.visitText"),
          }}
        >
          {t("platform.companies")}
        </Label>
        <AllCompanies />
      </Panel>
    </Screen>
  );
}
