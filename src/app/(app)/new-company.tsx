import { useTranslation } from "react-i18next";
import { CompanyForm } from "@/components/CompanyForm";
import { Invitations } from "@/components/FirstCompany";
import { Panel, Screen } from "@/components/ui";

export default function NewCompany() {
  const { t } = useTranslation();
  return (
    <Screen title={t("company.add")}>
      <Invitations />
      <Panel style={{ maxWidth: 560 }}>
        <CompanyForm />
      </Panel>
    </Screen>
  );
}
