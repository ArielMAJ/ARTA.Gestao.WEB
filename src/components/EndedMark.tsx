import { useTranslation } from "react-i18next";
import type { How } from "@/lib/ended";
import { useTheme } from "@/lib/theme";
import type { SetupKind } from "@/lib/types";
import { Icon, Row, Text } from "./ui";

/** What the person chose for something that the AI prepared, in the words of the button */
export function EndedMark({
  how,
  kind,
  isNew = true,
}: {
  how: How;
  kind?: SetupKind | "ticket";
  isNew?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isSaved = how === "saved";
  const said = !isSaved
    ? "left"
    : kind === "remove" ||
        kind === "restore" ||
        kind === "invite" ||
        kind === "ticket"
      ? kind
      : isNew
        ? "saved"
        : "confirmed";
  return (
    <Row gap={6} style={{ justifyContent: "flex-end" }}>
      <Icon
        name={isSaved ? "check-circle" : "x-circle"}
        size={15}
        color={isSaved ? theme.income : theme.muted}
      />
      <Text
        kind="small"
        tone={isSaved ? undefined : "muted"}
        accessibilityLiveRegion="polite"
      >
        {t(`ended.${said}`)}
      </Text>
    </Row>
  );
}
