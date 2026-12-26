import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ShareButton } from "@/components/CopyLink";
import { ExpenseSheet } from "@/components/ExpenseForm";
import { ExpenseList } from "@/components/ExpenseList";
import { aligned } from "@/components/Marks";
import { Notice, Row, Sheet, Text } from "@/components/ui";
import { useCompany } from "@/lib/company";
import { useCategories, useExpense } from "@/lib/data";
import { dateAndTime, longDay } from "@/lib/dates";
import { money } from "@/lib/money";
import type { Expense } from "@/lib/types";

const leave = () => router.replace("/expenses");

/** What the link of an expense opens: the same sheet, over the others. Who can't see it
 * gets the same as when it isn't there. */
export default function ExpensePage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error } = useExpense(id);
  return (
    <>
      <ExpenseList />
      {data?.can_edit && <ExpenseSheet expense={data} onClose={leave} />}
      {data && !data.can_edit && <Details expense={data} />}
      {error && !data && (
        <Sheet open title={t("expense.one")} onClose={leave}>
          <Notice>{error.message}</Notice>
        </Sheet>
      )}
    </>
  );
}

/** For who can only look at it. */
function Details({ expense }: { expense: Expense }) {
  const { t } = useTranslation();
  const company = useCompany();
  const categories = useCategories().data ?? [];
  return (
    <Sheet
      open
      title={t("expense.one")}
      onClose={leave}
      footer={
        <ShareButton
          roomy
          path={`/expenses/${expense.id}`}
          text={t("share.seeExpense", { company: company.name })}
        />
      }
    >
      <Row wrap style={{ justifyContent: "space-between" }}>
        <Text kind="heading">
          {categories.find(({ key }) => key === expense.category)?.label ??
            expense.category}
        </Text>
        <Text kind="figure" style={[{ fontSize: 24 }, aligned]}>
          {money(expense.amount)}
        </Text>
      </Row>
      <Text tone={expense.paid ? "muted" : "late"}>
        {[
          longDay(expense.date),
          t(expense.paid ? "expense.paid" : "expense.toPay"),
        ].join(" · ")}
      </Text>
      {(["supplier", "description"] as const).map(
        (key) =>
          !!expense[key] && (
            <View key={key} style={{ gap: 3 }}>
              <Text kind="small" tone="muted">
                {t(`expense.${key}`)}
              </Text>
              <Text selectable>{expense[key]}</Text>
            </View>
          )
      )}
      <Text kind="small" tone="muted">
        {t(`expense.from.${expense.source}`, {
          name: expense.created_by_name,
          date: dateAndTime(expense.created_at),
        })}
      </Text>
    </Sheet>
  );
}
