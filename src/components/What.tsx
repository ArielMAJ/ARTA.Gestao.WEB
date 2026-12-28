import { useTranslation } from "react-i18next";
import { fullDay } from "@/lib/dates";
import { money, number } from "@/lib/money";
import type { Change } from "@/lib/types";
import { Text } from "./ui";

/** "Km rodado: 60 → 100" */
export function What({ change }: { change: Change }) {
  const { t } = useTranslation();
  const say = (value: Change["before"]): string => {
    if (value === null || value === "") return t("history.nothing");
    if (value === true) return t("common.yes");
    if (value === false) return t("common.no");
    switch (change.type) {
      case "money":
        return money(value);
      case "number":
        return number(value);
      case "date":
        return fullDay(value);
      case "status":
        return t(`status.${value as "done"}`);
      case "role":
        return t(`roles.${value as "staff"}`);
      default:
        if (change.field === "color") return t(`colors.${value as "blue"}`);
        if (change.field === "kind") {
          return t(`history.kinds.${value as "company"}`);
        }
        return value;
    }
  };
  const label =
    change.label ||
    t(`history.fields.${change.field as "status"}`, {
      defaultValue: change.field,
    });
  // Too long to show, such as a table of prices
  const isOnlySaid = change.before === null && change.after === null;
  return (
    <Text kind="small">
      <Text kind="small" tone="muted">
        {label}
        {isOnlySaid ? "" : ": "}
      </Text>
      {!isOnlySaid && `${say(change.before)} → ${say(change.after)}`}
    </Text>
  );
}
