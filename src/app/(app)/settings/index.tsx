import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { CompanyAreas } from "@/components/CompanyAreas";
import { CompanyPanel } from "@/components/CompanyPanel";
import { CompanyMark } from "@/components/Marks";
import { useAreas } from "@/components/Places";
import { Button, Screen } from "@/components/ui";
import { useCompany, useWords } from "@/lib/company";
import { hrefOf } from "@/lib/places";
import { useIsWide } from "@/lib/theme";

/** Everything about the company that is open. Each one sees only what they can open. */
export default function MyCompany() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const company = useCompany();
  const hasDetails = useAreas().some(({ areas }) => areas.includes("details"));
  const words = useWords();
  return (
    <Screen
      fills={wide}
      mark={<CompanyMark name={company.name} size={wide ? 56 : 44} />}
      title={company.name}
      subtitle={
        wide
          ? [company.tax_id, company.city, company.phone]
              .filter(Boolean)
              .join(" · ")
          : company.tax_id || undefined
      }
      actions={
        hasDetails && (
          <Button
            isLink
            iconOnly={!wide}
            icon="edit-2"
            label={t("settings.areas.details", words)}
            onPress={() => router.navigate(hrefOf("details") as "/")}
          />
        )
      }
    >
      {wide ? <CompanyPanel /> : <CompanyAreas without="details" />}
    </Screen>
  );
}
