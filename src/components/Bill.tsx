import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { money, number } from "@/lib/money";
import { useTheme } from "@/lib/theme";
import type { BillLine } from "@/lib/types";
import { aligned } from "./Marks";
import { Text } from "./ui";

/** How the total was made, line by line, in the words of the company. */
export function Bill({
  lines,
  total,
}: {
  lines: BillLine[];
  total: string | number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const explain = (line: BillLine): string | null => {
    if (line.kind === "percent" && line.rate) return `${number(line.rate)}%`;
    if (line.kind !== "per_unit" || !line.quantity || !line.rate) return null;
    const parts = `${number(line.quantity)} × ${money(line.rate)}`;
    return line.included
      ? `${parts} · ${t("bill.after", { included: number(line.included) })}`
      : parts;
  };
  return (
    <View style={{ gap: 8 }}>
      {lines.map((line, index) => {
        const how = explain(line);
        return (
          <View
            key={index}
            style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}
          >
            <View style={{ flex: 1 }}>
              <Text>
                {line.kind === "agreed" ? t("bill.agreed") : line.label}
              </Text>
              {how && (
                <Text kind="small" tone="muted">
                  {how}
                </Text>
              )}
            </View>
            <Text kind="figure" style={aligned}>
              {money(line.amount)}
            </Text>
          </View>
        );
      })}
      <View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          paddingTop: 8,
          borderTopWidth: 1,
          borderColor: theme.line,
        }}
      >
        <Text kind="strong">{t("bill.total")}</Text>
        <Text
          kind="figure"
          testID="total"
          style={[{ fontSize: 26, lineHeight: 32 }, aligned]}
        >
          {money(total)}
        </Text>
      </View>
    </View>
  );
}
