import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Download } from "@/components/Download";
import { useAdd } from "@/components/Add";
import { AskAi } from "@/components/AdjustWithAi";
import { LongList } from "@/components/LongList";
import { SkeletonList, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import { Chip, Empty, Fetched, Icon, Row, Screen, Text } from "@/components/ui";
import { useRights } from "@/lib/company";
import { itemsOf, useCategories, useExpenses } from "@/lib/data";
import { fullDay, lastDay, thisMonth } from "@/lib/dates";
import { useKeptList } from "@/lib/kept-list";
import { money } from "@/lib/money";
import { usePageParams } from "@/lib/page";
import { RADIUS, useTheme } from "@/lib/theme";

export function ExpenseList() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { canWrite } = useRights();
  const asked = usePageParams<{ paid: string }>().paid === "no";
  const [{ onlyUnpaid, month }, choose, place] = useKeptList({
    onlyUnpaid: asked,
    month: thisMonth(),
  });
  const { openExpense } = useAdd();
  const categories = useCategories().data ?? [];
  const expenses = useExpenses(
    onlyUnpaid ? { paid: false } : { start: `${month}-01`, end: lastDay(month) }
  );
  const items = itemsOf(expenses.data);
  const first = expenses.data?.pages[0];
  return (
    <Screen
      title={t("nav.expenses")}
      actions={canWrite && <AskAi isShort about="expenses" />}
      main={
        canWrite
          ? {
              icon: "plus",
              label: t("expense.add"),
              onPress: () => openExpense(null),
            }
          : undefined
      }
    >
      <Row wrap gap={12}>
        <Chip
          label={t("expense.month")}
          on={!onlyUnpaid}
          onPress={() => choose({ onlyUnpaid: false })}
        />
        <Chip
          label={t("expense.unpaid")}
          on={onlyUnpaid}
          onPress={() => choose({ onlyUnpaid: true })}
        />
        {!onlyUnpaid && (
          <MonthPicker month={month} onChange={(month) => choose({ month })} />
        )}
      </Row>
      <Fetched
        query={expenses}
        placeholder={<SkeletonList rows={6} height={64} />}
      >
        {() =>
          items.length ? (
            <View
              style={{ gap: 8, opacity: expenses.isPlaceholderData ? 0.6 : 1 }}
            >
              <Row wrap style={{ justifyContent: "space-between" }}>
                <Text tone="muted">
                  {t("expense.count", { count: first?.count ?? 0 })}
                  {": "}
                  <Text kind="figure" style={aligned}>
                    {money(first?.total ?? 0)}
                  </Text>
                </Text>
                {!onlyUnpaid && <Download kind="expenses" month={month} />}
              </Row>
              <LongList items={items} pages={expenses} place={place}>
                {(one) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      one.can_edit
                        ? openExpense(one)
                        : router.navigate(`/expenses/${one.id}`)
                    }
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      borderRadius: RADIUS.panel,
                      borderWidth: 1,
                      borderColor: theme.edge,
                      backgroundColor: pressed ? theme.sunken : theme.surface,
                    })}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text kind="strong">
                        {categories.find(({ key }) => key === one.category)
                          ?.label ?? one.category}
                      </Text>
                      <Text kind="small" tone="muted" numberOfLines={2}>
                        {[fullDay(one.date), one.supplier, one.description]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 3 }}>
                      <Text kind="figure" style={[{ fontSize: 19 }, aligned]}>
                        {money(one.amount)}
                      </Text>
                      {!one.paid && (
                        <Row gap={5}>
                          <Icon name="clock" size={13} color={theme.late} />
                          <Text kind="small" tone="late">
                            {t("expense.toPay")}
                          </Text>
                        </Row>
                      )}
                    </View>
                  </Pressable>
                )}
              </LongList>
            </View>
          ) : (
            <Empty title={t("expense.none")} message={t("expense.noneText")} />
          )
        }
      </Fetched>
    </Screen>
  );
}
