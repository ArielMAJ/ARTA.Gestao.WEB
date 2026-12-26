import { useTranslation } from "react-i18next";
import { Linking } from "react-native";
import { Button, Panel, Row, Text } from "@/components/ui";
import { APP_NAME, AUTHOR } from "@/lib/about";
import { ApiError } from "@/lib/api";

/** Whether who takes care of the platform can still let this person in. */
export const canAskForAccount = (error: unknown): boolean =>
  error instanceof ApiError &&
  ["ACCOUNTS_FULL", "NOT_INVITED", "NOT_ALLOWED"].includes(error.code);

/** What to do when an account can't be created by oneself. */
export function AskForAccount() {
  const { t } = useTranslation();
  const subject = `${APP_NAME}: ${t("auth.askSubject")}`;
  return (
    <Panel>
      <Text kind="heading">{t("auth.ask")}</Text>
      <Text>{t("auth.askText")}</Text>
      <Row wrap>
        <Button
          icon="mail"
          label={AUTHOR.email}
          onPress={() =>
            Linking.openURL(
              `mailto:${AUTHOR.email}?subject=${encodeURIComponent(subject)}`
            )
          }
        />
      </Row>
    </Panel>
  );
}
