import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { monthName, monthsFrom, thisMonth } from "@/lib/dates";
import { Swap } from "./motion";
import { Button, Text } from "./ui";

export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Button
        iconOnly
        icon="chevron-left"
        label={t("month.before")}
        onPress={() => onChange(monthsFrom(month, -1))}
      />
      <View style={{ minWidth: 148, alignItems: "center" }}>
        <Swap text={monthName(month)}>
          {(name) => <Text kind="strong">{name}</Text>}
        </Swap>
      </View>
      <Button
        iconOnly
        icon="chevron-right"
        label={t("month.after")}
        disabled={month >= monthsFrom(thisMonth(), 12)}
        onPress={() => onChange(monthsFrom(month, 1))}
      />
    </View>
  );
}
