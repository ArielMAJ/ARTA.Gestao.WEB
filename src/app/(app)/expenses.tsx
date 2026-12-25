import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Download } from "@/components/Download";
import { ExpenseForm, NEW_EXPENSE } from "@/components/ExpenseForm";
import { SkeletonList, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import {
  Button,
  Chip,
  Empty,
  Fetched,
  Icon,
  Row,
  Screen,
  Sheet,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import {
  itemsOf,
  useCategories,
  useDelete,
  useExpenses,
  useSaveExpense,
} from "@/lib/data";
import { fullDay, lastDay, thisMonth } from "@/lib/dates";
import { money } from "@/lib/money";
import { RADIUS, useTheme } from "@/lib/theme";
import type { Expense } from "@/lib/types";

export default function Expenses() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { canWrite } = useRights();
  const asked = useLocalSearchParams<{ paid?: string }>().paid === "no";
  const [onlyUnpaid, setOnlyUnpaid] = useState(asked);
  const [month, setMonth] = useState(thisMonth());
  const [open, setOpen] = useState<Expense | "new" | null>(null);
  const categories = useCategories().data ?? [];
  const expenses = useExpenses(
    onlyUnpaid ? { paid: false } : { start: `${month}-01`, end: lastDay(month) }
  );
  const items = itemsOf(expenses.data);
  const first = expenses.data?.pages[0];
  return (
    <Screen
      title={t("nav.expenses")}
      actions={
        canWrite && (
          <Button
            kind="main"
            icon="plus"
            label={t("expense.add")}
            onPress={() => setOpen("new")}
          />
        )
      }
    >
      <Row wrap gap={12}>
        <Chip
          label={t("expense.month")}
          on={!onlyUnpaid}
          onPress={() => setOnlyUnpaid(false)}
        />
        <Chip
          label={t("expense.unpaid")}
          on={onlyUnpaid}
          onPress={() => setOnlyUnpaid(true)}
        />
        {!onlyUnpaid && <MonthPicker month={month} onChange={setMonth} />}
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
              {items.map((one) => (
                <Pressable
                  key={one.id}
                  accessibilityRole="button"
                  disabled={!one.can_edit}
                  onPress={() => setOpen(one)}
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
              ))}
              {expenses.hasNextPage && (
                <Button
                  label={t("common.showMore")}
                  busy={expenses.isFetchingNextPage}
                  onPress={() => expenses.fetchNextPage()}
                />
              )}
            </View>
          ) : (
            <Empty title={t("expense.none")} message={t("expense.noneText")} />
          )
        }
      </Fetched>
      {open && (
        <ExpenseSheet
          key={open === "new" ? "new" : open.id}
          expense={open === "new" ? null : open}
          onClose={() => setOpen(null)}
        />
      )}
    </Screen>
  );
}

function ExpenseSheet({
  expense,
  onClose,
}: {
  expense: Expense | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveExpense();
  const remove = useDelete("expenses");
  const [sure, setSure] = useState(false);
  return (
    <Sheet
      open
      title={t(expense ? "expense.one" : "expense.add")}
      onClose={onClose}
    >
      <ExpenseForm
        expense={
          expense
            ? {
                category: expense.category,
                date: expense.date,
                amount: expense.amount,
                description: expense.description,
                supplier: expense.supplier,
                paid: expense.paid,
              }
            : NEW_EXPENSE
        }
        isSaving={save.isPending}
        error={save.error ?? remove.error}
        onSave={(body) =>
          save.mutate(
            { id: expense?.id, expense: body },
            { onSuccess: onClose }
          )
        }
      />
      {expense && (
        <Button
          kind="danger"
          icon="trash-2"
          label={t(sure ? "common.sure" : "common.delete")}
          busy={remove.isPending}
          onPress={() =>
            sure
              ? remove.mutate(expense.id, { onSuccess: onClose })
              : setSure(true)
          }
        />
      )}
    </Sheet>
  );
}
